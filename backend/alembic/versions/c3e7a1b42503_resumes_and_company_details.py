"""CV table, company details and verification requests, profile languages.

Existing applications keep the address of their CV in `resume_url`.

Revision ID: c3e7a1b42503
Revises: b2d6f0a31402
Create Date: 2026-12-31 15:13:56.989573

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'c3e7a1b42503'
down_revision: Union[str, None] = 'b2d6f0a31402'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('resumes',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('file_name', sa.String(length=150), nullable=False),
    sa.Column('content_type', sa.String(length=100), nullable=False),
    sa.Column('size_bytes', sa.Integer(), nullable=False),
    sa.Column('storage_key', sa.String(length=255), nullable=False),
    sa.Column('is_default', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('removed_at', sa.DateTime(timezone=True), nullable=True),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('storage_key')
    )
    op.create_index(op.f('ix_resumes_user_id'), 'resumes', ['user_id'], unique=False)
    op.create_index('uq_resumes_one_default_per_user', 'resumes', ['user_id'], unique=True, postgresql_where=sa.text('is_default'))
    op.add_column('applications', sa.Column('resume_id', sa.UUID(), nullable=True))
    op.alter_column('applications', 'resume_url',
               existing_type=sa.VARCHAR(length=500),
               nullable=True)
    op.create_index(op.f('ix_applications_resume_id'), 'applications', ['resume_id'], unique=False)
    op.create_foreign_key('applications_resume_id_fkey', 'applications', 'resumes', ['resume_id'], ['id'], ondelete='SET NULL')
    op.add_column('companies', sa.Column('company_size', sa.String(length=20), nullable=True))
    op.add_column('companies', sa.Column('website', sa.String(length=255), nullable=True))
    op.add_column('companies', sa.Column('registration_number', sa.String(length=100), nullable=True))
    op.add_column('companies', sa.Column('verification_note', sa.Text(), nullable=True))
    op.add_column('companies', sa.Column('verification_submitted_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('companies', sa.Column('verification_feedback', sa.Text(), nullable=True))
    # Companies already waiting for a review keep waiting; new ones have to ask.
    op.alter_column('companies', 'verification_status', server_default='unverified')
    op.add_column('job_seeker_profiles', sa.Column('languages', sa.JSON(), nullable=True))


def downgrade() -> None:
    op.execute("UPDATE companies SET verification_status = 'pending' WHERE verification_status = 'unverified'")
    op.alter_column('companies', 'verification_status', server_default='pending')
    # CVs from the new table cannot be expressed in the old schema.
    op.execute("UPDATE applications SET resume_url = '' WHERE resume_url IS NULL")
    op.drop_column('job_seeker_profiles', 'languages')
    op.drop_column('companies', 'verification_feedback')
    op.drop_column('companies', 'verification_submitted_at')
    op.drop_column('companies', 'verification_note')
    op.drop_column('companies', 'registration_number')
    op.drop_column('companies', 'website')
    op.drop_column('companies', 'company_size')
    op.drop_constraint('applications_resume_id_fkey', 'applications', type_='foreignkey')
    op.drop_index(op.f('ix_applications_resume_id'), table_name='applications')
    op.alter_column('applications', 'resume_url',
               existing_type=sa.VARCHAR(length=500),
               nullable=False)
    op.drop_column('applications', 'resume_id')
    op.drop_index('uq_resumes_one_default_per_user', table_name='resumes', postgresql_where=sa.text('is_default'))
    op.drop_index(op.f('ix_resumes_user_id'), table_name='resumes')
    op.drop_table('resumes')

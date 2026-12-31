"""Job details and search indexes; application timeline; one active application per job.

Revision ID: d4f8b2c53604
Revises: c3e7a1b42503
Create Date: 2026-12-31 15:21:22.213655

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'd4f8b2c53604'
down_revision: Union[str, None] = 'c3e7a1b42503'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    duplicates = op.get_bind().scalar(
        sa.text(
            "SELECT count(*) FROM (SELECT 1 FROM applications "
            "WHERE status NOT IN ('rejected', 'withdrawn') "
            "GROUP BY job_id, applicant_id HAVING count(*) > 1) AS d"
        )
    )
    if duplicates:
        raise RuntimeError(
            f"{duplicates} job seekers have more than one active application for the same job. "
            "Set the extra ones to 'withdrawn' or 'rejected', then run this migration again."
        )
    # A trusted extension: the owner of the database may create it.
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")

    op.create_table('application_status_changes',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('application_id', sa.UUID(), nullable=False),
    sa.Column('status', sa.String(length=20), nullable=False),
    sa.Column('changed_at', sa.DateTime(timezone=True), server_default=sa.text('clock_timestamp()'), nullable=False),
    sa.ForeignKeyConstraint(['application_id'], ['applications.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_application_status_changes_application_id'), 'application_status_changes', ['application_id'], unique=False)
    op.create_index('uq_applications_one_active', 'applications', ['job_id', 'applicant_id'], unique=True, postgresql_where=sa.text("status NOT IN ('rejected', 'withdrawn')"))
    op.create_index('ix_companies_name_trgm', 'companies', ['name'], unique=False, postgresql_using='gin', postgresql_ops={'name': 'gin_trgm_ops'})
    op.add_column('jobs', sa.Column('education_level', sa.String(length=20), nullable=True))
    op.add_column('jobs', sa.Column('vacancies', sa.Integer(), server_default='1', nullable=False))
    op.add_column('jobs', sa.Column('region', sa.String(length=100), nullable=True))
    op.add_column('jobs', sa.Column('work_arrangement', sa.String(length=20), server_default='on-site', nullable=False))
    op.add_column('jobs', sa.Column('industry', sa.String(length=100), nullable=True))
    op.create_index('ix_jobs_industry', 'jobs', [sa.literal_column('lower(industry)')], unique=False)
    op.create_index('ix_jobs_title_trgm', 'jobs', ['title'], unique=False, postgresql_using='gin', postgresql_ops={'title': 'gin_trgm_ops'})

    op.execute("UPDATE jobs SET is_remote = true WHERE employment_type = 'remote'")
    op.execute("UPDATE jobs SET work_arrangement = 'remote' WHERE is_remote")
    op.execute(
        "UPDATE jobs SET industry = companies.industry FROM companies "
        "WHERE companies.id = jobs.company_id"
    )
    # Withdrawn applications no longer count towards a job's number of applicants.
    op.execute(
        "UPDATE jobs SET applications_count = (SELECT count(*) FROM applications "
        "WHERE applications.job_id = jobs.id AND applications.status <> 'withdrawn')"
    )
    # Rebuild the timeline from the moments that were recorded.
    insert = "INSERT INTO application_status_changes (id, application_id, status, changed_at) "
    op.execute(insert + "SELECT gen_random_uuid(), id, 'applied', applied_at FROM applications")
    op.execute(
        insert + "SELECT gen_random_uuid(), id, 'viewed', viewed_at FROM applications "
        "WHERE viewed_at IS NOT NULL"
    )
    op.execute(
        insert + "SELECT gen_random_uuid(), id, status, updated_at FROM applications "
        "WHERE status NOT IN ('applied', 'viewed')"
    )


def downgrade() -> None:
    op.drop_index('ix_jobs_title_trgm', table_name='jobs', postgresql_using='gin', postgresql_ops={'title': 'gin_trgm_ops'})
    op.drop_index('ix_jobs_industry', table_name='jobs')
    op.drop_column('jobs', 'industry')
    op.drop_column('jobs', 'work_arrangement')
    op.drop_column('jobs', 'region')
    op.drop_column('jobs', 'vacancies')
    op.drop_column('jobs', 'education_level')
    op.drop_index('ix_companies_name_trgm', table_name='companies', postgresql_using='gin', postgresql_ops={'name': 'gin_trgm_ops'})
    op.drop_index('uq_applications_one_active', table_name='applications', postgresql_where=sa.text("status NOT IN ('rejected', 'withdrawn')"))
    op.drop_index(op.f('ix_application_status_changes_application_id'), table_name='application_status_changes')
    op.drop_table('application_status_changes')

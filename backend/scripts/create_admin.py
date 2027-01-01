#!/usr/bin/env python
"""Create an administrator, or make an existing user one.

Administrators are never made through the public API. Run this on the server:

    python scripts/create_admin.py admin@example.com Ada Lovelace

It asks for the password. Scripts can set ADMIN_PASSWORD instead. A password on
the command line would end up in the shell history, so that is not accepted.

Add the address to SUPER_ADMIN_EMAILS for the actions that only super
administrators may do.
"""

import argparse
import asyncio
import getpass
import os
import sys
from datetime import UTC, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from pydantic import ValidationError
from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.core.security import get_password_hash
from app.models.user import User, UserRole
from app.schemas.auth import UserCreate


def _read_password() -> str:
    if password := os.environ.get("ADMIN_PASSWORD"):
        return password
    password = getpass.getpass("Password: ")
    if password != getpass.getpass("Repeat the password: "):
        sys.exit("The passwords do not match.")
    return password


async def create_admin(email: str, first_name: str, last_name: str) -> None:
    email = email.strip().lower()
    async with AsyncSessionLocal() as session:
        user = await session.scalar(select(User).where(User.email == email))
        if user is not None:
            user.role = UserRole.admin
            user.is_active = True
            await session.commit()
            print(f"{email} is now an administrator. Their password did not change.")
            return
        try:
            data = UserCreate(
                email=email,
                password=_read_password(),
                first_name=first_name,
                last_name=last_name,
                role="employer",  # checked like any registration, then replaced
            )
        except ValidationError as error:
            sys.exit("\n".join(problem["msg"] for problem in error.errors()))
        session.add(
            User(
                email=data.email,
                first_name=data.first_name,
                last_name=data.last_name,
                hashed_password=get_password_hash(data.password),
                role=UserRole.admin,
                is_active=True,
                is_verified=True,
                email_verified_at=datetime.now(UTC),
            )
        )
        await session.commit()
        print(f"Administrator {email} created.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Create or promote an administrator")
    parser.add_argument("email")
    parser.add_argument("first_name", nargs="?", default="JobFinder")
    parser.add_argument("last_name", nargs="?", default="Admin")
    args = parser.parse_args()
    asyncio.run(create_admin(args.email, args.first_name, args.last_name))

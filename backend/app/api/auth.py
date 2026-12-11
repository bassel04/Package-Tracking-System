from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.auth import verify_password, get_password_hash, create_access_token, get_current_user
from app.models.user import User, UserRole
from app.schemas.auth import LoginRequest, LoginResponse, PublicUser, RegistrationRequest
from app.schemas.user import UserResponse

router = APIRouter(prefix="/api/auth", tags=["auth"])

@router.post("/register", response_model=UserResponse, status_code=201)
async def register(user_data: RegistrationRequest, db: AsyncSession = Depends(get_db)):
    existing_user = select(User.id).where(User.email == user_data.email)
    if await db.scalar(existing_user) is not None:
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        email=user_data.email,
        password_hash=await run_in_threadpool(get_password_hash, user_data.password),
        name=user_data.name,
        phone=user_data.phone,
        role=UserRole.USER,
    )
    db.add(user)
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        if await db.scalar(existing_user) is not None:
            raise HTTPException(status_code=409, detail="Email already registered") from error
        raise

    await db.refresh(user)
    return user

@router.post("/login", response_model=LoginResponse)
async def login(data: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = await db.scalar(select(User).where(User.email == data.email))
    if user is None or not await run_in_threadpool(verify_password, data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_access_token({"sub": user.email})
    return LoginResponse(access_token=token, user=PublicUser.model_validate(user))

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints


NonBlankText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class RegistrationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: NonBlankText = Field(max_length=120)
    email: EmailStr = Field(max_length=255)
    phone: NonBlankText = Field(max_length=20)
    password: str = Field(min_length=8, max_length=128, repr=False)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128, repr=False)


class PublicUser(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    phone: str | None
    role: Literal["USER", "COURIER", "ADMIN"]


class LoginResponse(BaseModel):
    access_token: str = Field(repr=False)
    token_type: Literal["bearer"] = "bearer"
    user: PublicUser

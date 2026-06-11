from pydantic import BaseModel

class LoginResponse(BaseModel):
    token: str
    user_id: str
    name: str
    email: str

class UserResponse(BaseModel):
    user_id: str
    name: str
    email: str
    face_enrolled: bool

class ErrorResponse(BaseModel):
    detail: str

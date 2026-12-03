class ApiError(Exception):
    def __init__(self, message: str, status: int = 400, details: object | None = None):
        super().__init__(message)
        self.message = message
        self.status = status
        self.details = details


def not_found(message: str = "Not found") -> ApiError:
    return ApiError(message, 404)


def unauthorized(message: str = "You must be signed in to do that") -> ApiError:
    return ApiError(message, 401)


def forbidden(message: str = "You do not have access to that") -> ApiError:
    return ApiError(message, 403)

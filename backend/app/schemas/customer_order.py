from typing import Annotated

from pydantic import AwareDatetime, BaseModel, ConfigDict, StringConstraints


LocationText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=255),
]
PackageDetailsText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=2000),
]


class OrderCreate(BaseModel):
    """Data a customer is allowed to submit when creating an order."""

    model_config = ConfigDict(extra="forbid")

    pickup_location: LocationText
    dropoff_location: LocationText
    package_details: PackageDetailsText
    delivery_time: AwareDatetime

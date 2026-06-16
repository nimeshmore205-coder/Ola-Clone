def driver_schema(user_id, ambulance_number, license_number):
    return {
        "user_id": user_id,          # link to users collection
        "ambulance_number": ambulance_number,
        "license_number": license_number,
        "is_active": False,          # online / offline
        "latitude": None,
        "longitude": None
    }

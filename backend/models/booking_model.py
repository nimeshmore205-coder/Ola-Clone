from datetime import datetime

def booking_schema(user_id, pickup_location, latitude, longitude):
    return {
        "user_id": user_id,          # patient
        "driver_id": None,           # assigned later
        "pickup_location": pickup_location,
        "latitude": latitude,
        "longitude": longitude,
        "status": "SEARCHING",       # SEARCHING → ACCEPTED → ARRIVED → COMPLETED
        "created_at": datetime.now()
    }

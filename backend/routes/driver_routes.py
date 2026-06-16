from flask import Blueprint, request, jsonify
from database import mongo
from bson.objectid import ObjectId

driver_bp = Blueprint("driver", __name__)

@driver_bp.route("/accept", methods=["POST"])
def accept_booking():
    data = request.json

    mongo.db.bookings.update_one(
        {"_id": ObjectId(data["booking_id"])},
        {"$set": {
            "status": "accepted",
            "driver": data["driver_email"]
        }}
    )

    return jsonify({"message": "Booking accepted"})

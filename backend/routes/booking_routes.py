from flask import Blueprint, request, jsonify
from database import mongo
from models.booking_model import booking_schema

booking_bp = Blueprint("booking", __name__)

@booking_bp.route("/create", methods=["POST"])
def create_booking():
    data = request.json

    booking = booking_schema(
        data["email"],
        data["pickup_location"]
    )

    mongo.db.bookings.insert_one(booking)
    return jsonify({"message": "Ambulance booked successfully"})

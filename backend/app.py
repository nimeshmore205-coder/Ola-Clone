from flask import Flask, request, jsonify
from flask_cors import CORS
from database import mongo
from bson.objectid import ObjectId
from datetime import datetime

app = Flask(__name__)
CORS(app)

# MongoDB
app.config["MONGO_URI"] = (
    "mongodb+srv://partht348_db_user:Parth005757@cluster0.4a4mldv.mongodb.net/ambulance"
    "?retryWrites=true&w=majority&tls=true"
)

mongo.init_app(app)

# =========================
# AUTH
# =========================

@app.route("/api/auth/register", methods=["POST"])
def register():
    data = request.json
    if not data:
        return jsonify({"message": "No data"}), 400

    if mongo.db.users.find_one({"email": data["email"]}):
        return jsonify({"message": "User already exists"}), 400

    user = {
        "name": data.get("name", ""),
        "email": data["email"],
        "role": None
    }

    mongo.db.users.insert_one(user)
    return jsonify({"message": "Registered"}), 201


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.json
    email = data.get("email")

    if not email:
        return jsonify({"message": "Email required"}), 400

    # 🔥 AUTO CREATE USER IF NOT EXISTS
    user = mongo.db.users.find_one({"email": email})
    if not user:
        user_id = mongo.db.users.insert_one({
            "email": email,
            "name": email.split("@")[0],
            "role": None
        }).inserted_id
        user = mongo.db.users.find_one({"_id": user_id})

    return jsonify({
        "user_id": str(user["_id"]),
        "email": user["email"],
        "role": user.get("role")
    })


# =========================
# DRIVER
# =========================

@app.route("/api/driver/register", methods=["POST"])
def register_driver():
    data = request.json

    if not data or not data.get("user_id"):
        return jsonify({"message": "user_id required"}), 400

    existing = mongo.db.drivers.find_one({"user_id": data["user_id"]})
    if existing:
        return jsonify({
            "driver_id": str(existing["_id"]),
            "message": "Already registered"
        })

    driver_id = mongo.db.drivers.insert_one({
        "user_id": data["user_id"],
        "ambulance_number": data["ambulance_number"],
        "license_number": data["license_number"],
        "is_active": False,
        "latitude": None,
        "longitude": None
    }).inserted_id

    return jsonify({
        "message": "Driver registered",
        "driver_id": str(driver_id)
    })


@app.route("/api/driver/by-user/<user_id>")
def get_driver_by_user(user_id):
    driver = mongo.db.drivers.find_one({"user_id": user_id})
    if not driver:
        return jsonify(None), 404

    driver["_id"] = str(driver["_id"])
    return jsonify(driver)


@app.route("/api/driver/start", methods=["POST"])
def driver_start():
    data = request.json
    mongo.db.drivers.update_one(
        {"_id": ObjectId(data["driver_id"])},
        {"$set": {
            "is_active": True,
            "latitude": data["latitude"],
            "longitude": data["longitude"]
        }}
    )
    return jsonify({"message": "ONLINE"})


@app.route("/api/driver/stop", methods=["POST"])
def driver_stop():
    data = request.json
    mongo.db.drivers.update_one(
        {"_id": ObjectId(data["driver_id"])},
        {"$set": {"is_active": False}}
    )
    return jsonify({"message": "OFFLINE"})

@app.route("/api/driver/location", methods=["POST"])
def update_driver_location():
    data = request.json

    if not data:
        return jsonify({"message": "No data"}), 400

    if not data.get("driver_id"):
        return jsonify({"message": "driver_id required"}), 400

    mongo.db.drivers.update_one(
        {"_id": ObjectId(data["driver_id"])},
        {"$set": {
            "latitude": data["latitude"],
            "longitude": data["longitude"]
        }}
    )

    return jsonify({"message": "Location updated successfully"})

@app.route("/api/driver/location/<driver_id>")
def get_driver_location(driver_id):
    driver = mongo.db.drivers.find_one(
        {"_id": ObjectId(driver_id)},
        {"latitude": 1, "longitude": 1}
    )

    if not driver:
        return jsonify({"message": "Driver not found"}), 404

    return jsonify({
        "latitude": driver.get("latitude"),
        "longitude": driver.get("longitude")
    })



@app.route("/api/driver/requests/<driver_id>")
def driver_requests(driver_id):
    booking = mongo.db.bookings.find_one({"status": "SEARCHING"})
    if not booking:
        return jsonify(None)

    booking["_id"] = str(booking["_id"])
    return jsonify(booking)


# =========================
# BOOKING
# =========================

@app.route("/api/booking/book", methods=["POST"])
def book():
    data = request.json

    booking_id = mongo.db.bookings.insert_one({
        "user_id": data["user_id"],
        "pickup_location": data["pickup_location"],
        "latitude": data["latitude"],
        "longitude": data["longitude"],
        "status": "SEARCHING",
        "driver_id": None,
        "created_at": datetime.utcnow()
    }).inserted_id

    return jsonify({"booking_id": str(booking_id)})


@app.route("/api/booking/accept", methods=["POST"])
def accept():
    data = request.json

    mongo.db.bookings.update_one(
        {"_id": ObjectId(data["booking_id"])},
        {"$set": {
            "status": "ACCEPTED",
            "driver_id": data["driver_id"]
        }}
    )

    return jsonify({"message": "Accepted"})


@app.route("/")
def home():
    return {"message": "Backend running"}


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)

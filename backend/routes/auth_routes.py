from flask import Blueprint, request, jsonify
from database import mongo
from models.user_model import user_schema
import bcrypt

auth_bp = Blueprint("auth", __name__)

@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.json

    if mongo.db.users.find_one({"email": data["email"]}):
        return jsonify({"message": "User already exists"}), 400

    hashed_pw = bcrypt.hashpw(
        data["password"].encode("utf-8"),
        bcrypt.gensalt()
    )

    user = user_schema(
        data["name"],
        data["email"],
        hashed_pw
    )

    mongo.db.users.insert_one(user)
    return jsonify({"message": "Registered successfully"}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.json
    user = mongo.db.users.find_one({"email": data["email"]})

    if user and bcrypt.checkpw(
        data["password"].encode("utf-8"),
        user["password"]
    ):
        return jsonify({
            "email": user["email"],
            "role": user["role"]
        })

    return jsonify({"message": "Invalid credentials"}), 401


@auth_bp.route("/select-role", methods=["POST"])
def select_role():
    data = request.json

    mongo.db.users.update_one(
        {"email": data["email"]},
        {"$set": {"role": data["role"]}}
    )

    return jsonify({"message": "Role updated successfully"})

import { initializeApp } from "firebase/app";
import { initializeAuth, getReactNativePersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";

const firebaseConfig = {
  apiKey: "AIzaSyAO7iC5SnidfJmOY3wdBVexUvdjfde1TE0",
  authDomain: "olaa-87dd9.firebaseapp.com",
  projectId: "olaa-87dd9",
  storageBucket: "olaa-87dd9.firebasestorage.app",
  messagingSenderId: "645328360670",
  appId: "1:645328360670:web:0f3e475bc61b8c789c1e4f"
};

const app = initializeApp(firebaseConfig);
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage)
});
const db = getFirestore(app);

export { app, auth, db };


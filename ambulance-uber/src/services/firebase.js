import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";
import { initializeApp } from "firebase/app";
import {
  getReactNativePersistence,
  initializeAuth
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyD6jPsKvWDBXJwUWoifELD9-HuPHC3fOFA",
  authDomain: "ambulance-app-f1dab.firebaseapp.com",
  projectId: "ambulance-app-f1dab",
  storageBucket: "ambulance-app-f1dab.appspot.com",
  messagingSenderId: "858617751504",
  appId: "1:858617751504:web:76ca388a61b24cea393bd5"
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage)
});

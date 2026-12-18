// 1) Thay các giá trị bên dưới bằng cấu hình Firebase của BẠN.
// Firebase Console > Project settings > Your apps > Web app > SDK setup.
export const firebaseConfig = {
  apiKey: "THAY_API_KEY",
  authDomain: "TEN_PROJECT.firebaseapp.com",
  projectId: "TEN_PROJECT",
  storageBucket: "TEN_PROJECT.firebasestorage.app",
  messagingSenderId: "THAY_SENDER_ID",
  appId: "THAY_APP_ID"
};

// Lấy từ Firebase Console > Project settings > Cloud Messaging > Web Push certificates.
export const vapidKey = "THAY_VAPID_PUBLIC_KEY";

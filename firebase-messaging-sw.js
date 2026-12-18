// Firebase Cloud Messaging background service worker.
// Điền đúng cấu hình Firebase Web App giống firebase-config.js.
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
firebase.initializeApp({
  apiKey: "THAY_API_KEY",
  authDomain: "TEN_PROJECT.firebaseapp.com",
  projectId: "TEN_PROJECT",
  storageBucket: "TEN_PROJECT.firebasestorage.app",
  messagingSenderId: "THAY_SENDER_ID",
  appId: "THAY_APP_ID"
});
const messaging=firebase.messaging();
messaging.onBackgroundMessage(payload=>{
  const title=payload.notification?.title||"StudyManager Pro";
  self.registration.showNotification(title,{body:payload.notification?.body||"Bạn có thông báo mới.",icon:"./icon.svg",data:payload.data||{}});
});
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(list=>{for(const c of list){if("focus" in c)return c.focus()}return clients.openWindow("./")}))});

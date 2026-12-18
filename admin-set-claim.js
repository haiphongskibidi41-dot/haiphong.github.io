// Chạy trên máy quản trị, KHÔNG tải file service-account.json lên GitHub.
// npm install firebase-admin
// GOOGLE_APPLICATION_CREDENTIALS="/đường/dẫn/service-account.json" node admin-set-claim.js EMAIL_ADMIN
const admin=require("firebase-admin");
const email=process.argv[2];
if(!email){console.error("Cách dùng: node admin-set-claim.js email-cua-ban");process.exit(1);}
admin.initializeApp({credential:admin.credential.applicationDefault()});
(async()=>{
  const user=await admin.auth().getUserByEmail(email);
  await admin.auth().setCustomUserClaims(user.uid,{admin:true});
  await admin.firestore().collection("admins").doc(user.uid).set({email:user.email,createdAt:admin.firestore.FieldValue.serverTimestamp()},{merge:true});
  console.log("Đã cấp quyền quản trị cho:",user.email);
  console.log("Đăng xuất rồi đăng nhập lại tài khoản này để nhận quyền mới.");
  process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});

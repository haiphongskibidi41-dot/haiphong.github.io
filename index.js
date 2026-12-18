const {onDocumentCreated}=require("firebase-functions/v2/firestore");
const {onDocumentUpdated}=require("firebase-functions/v2/firestore");
const {initializeApp}=require("firebase-admin/app");
const {getFirestore,FieldValue}=require("firebase-admin/firestore");
const {getMessaging}=require("firebase-admin/messaging");
initializeApp();
const db=getFirestore();

async function notifyAdmins(title,body,type,data={}){
  const snap=await db.collection("admins").get();
  const tokens=[];
  for(const adminDoc of snap.docs){
    const devices=await adminDoc.ref.collection("devices").get();
    devices.forEach(d=>{const token=d.data().token;if(token)tokens.push(token)});
  }
  await db.collection("notifications").add({title,body,type,data,createdAt:FieldValue.serverTimestamp()});
  if(tokens.length){
    const result=await getMessaging().sendEachForMulticast({
      tokens,
      notification:{title,body},
      data:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,String(v)])),
      webpush:{fcmOptions:{link:"/"}}
    });
    // Dọn token không còn hợp lệ.
    const bad=[];
    result.responses.forEach((r,i)=>{if(!r.success && ["messaging/registration-token-not-registered","messaging/invalid-registration-token"].includes(r.error?.code))bad.push(tokens[i])});
    if(bad.length){
      const batch=db.batch();
      for(const t of bad){const admins=await db.collection("admins").get();for(const a of admins.docs)batch.delete(a.ref.collection("devices").doc(t))}
      await batch.commit();
    }
  }
}
exports.studentRegistered=onDocumentCreated("users/{uid}",async event=>{
  const p=event.data.data();
  if(p.role!=="student")return;
  await notifyAdmins("Học sinh mới đăng ký",`${p.fullName||"Học sinh"} · ${p.className||""} · ${p.subject||""}`,"registration",{uid:event.params.uid});
});
exports.attendanceSubmitted=onDocumentCreated("attendance/{id}",async event=>{
  const a=event.data.data();
  await notifyAdmins("Có xác nhận điểm danh mới",`${a.studentName||"Học sinh"} · ${a.sessionLabel||""} · ${a.status==="present"?"Có mặt":"Nghỉ có phép"}`,"attendance",{attendanceId:event.params.id,studentId:a.studentId});
});

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, collection, addDoc, query, where, orderBy, onSnapshot, updateDoc, deleteDoc, serverTimestamp, getDocs } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getMessaging, getToken, isSupported } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js";
import { firebaseConfig, vapidKey } from "./firebase-config.js";

const configured = firebaseConfig.apiKey !== "THAY_API_KEY" && firebaseConfig.projectId !== "TEN_PROJECT";
const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat("vi-VN").format(Number(n)||0) + " ₫";
const dateKey = () => new Date().toLocaleDateString("en-CA");
const safe = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast = msg => { $("toast").textContent=msg; $("toast").classList.add("show"); setTimeout(()=>$("toast").classList.remove("show"),3200); };
let app,auth,db,currentUser=null,currentProfile=null,unsubs=[],deferredInstall=null,students=[],attendance=[],notifications=[];
if (!configured) {
  $("authView").classList.remove("hidden");
  $("loginForm").innerHTML = `<h2>Hoàn tất cấu hình Firebase</h2><p class="muted">Mở file <b>firebase-config.js</b>, thay cấu hình mẫu bằng thông tin dự án Firebase của bạn rồi tải lại trang.</p><p class="tiny muted">Không nhập mật khẩu hoặc API key bí mật vào nơi công khai. Firebase Web API key là thông tin định danh dự án; bảo mật dữ liệu phải dựa vào Authentication và Firestore Rules.</p>`;
} else {
  app=initializeApp(firebaseConfig); auth=getAuth(app); db=getFirestore(app);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./firebase-messaging-sw.js").catch(console.warn);
  onAuthStateChanged(auth, async user => {
    clearListeners(); currentUser=user; currentProfile=null;
    if(!user){showOnly("authView");$("logoutBtn").classList.add("hidden");$("whoami").textContent="";return;}
    try{
      const snap=await getDoc(doc(db,"users",user.uid));
      if(!snap.exists()){await signOut(auth);toast("Không tìm thấy hồ sơ tài khoản.");return;}
      currentProfile={uid:user.uid,...snap.data()};
      $("whoami").textContent=currentProfile.fullName||user.email;
      $("logoutBtn").classList.remove("hidden");
      const token=await user.getIdTokenResult(true);
      if(token.claims.admin){showOnly("adminView");startAdmin();enablePush().catch(e=>console.warn("Push:",e));}
      else{showOnly("studentView");renderStudent();listenStudent();}
    }catch(e){console.error(e);toast("Không tải được hồ sơ: "+friendly(e));}
  });
}
function showOnly(id){["authView","studentView","adminView"].forEach(x=>$(x).classList.toggle("hidden",x!==id));}
function clearListeners(){unsubs.forEach(f=>f());unsubs=[];}
function friendly(e){return ({ "auth/email-already-in-use":"Email này đã được đăng ký.","auth/invalid-email":"Email không hợp lệ.","auth/weak-password":"Mật khẩu cần ít nhất 8 ký tự.","auth/invalid-credential":"Email hoặc mật khẩu không đúng.","permission-denied":"Bạn không có quyền thực hiện thao tác này."})[e.code]||e.message||"Có lỗi xảy ra.";}
document.querySelectorAll("[data-auth]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-auth]").forEach(x=>x.classList.toggle("active",x===b));$("loginForm").classList.toggle("hidden",b.dataset.auth!=="login");$("registerForm").classList.toggle("hidden",b.dataset.auth!=="register");}));
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();try{await signInWithEmailAndPassword(auth,$("loginEmail").value.trim(),$("loginPassword").value);}catch(err){toast(friendly(err));}});
$("registerForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const data={fullName:$("regName").value.trim(),className:$("regClass").value.trim(),school:$("regSchool").value.trim(),parentName:$("regParent").value.trim(),subject:$("regSubject").value.trim(),schedule:$("regSchedule").value.trim()};
 try{
  const cred=await createUserWithEmailAndPassword(auth,$("regEmail").value.trim(),$("regPassword").value);
  await setDoc(doc(db,"users",cred.user.uid),{...data,email:cred.user.email,role:"student",feePerSession:0,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  toast("Tài khoản đã tạo. Chào mừng bạn!");
 }catch(err){toast(friendly(err));}
});
$("resetPassword").addEventListener("click",async()=>{const email=$("loginEmail").value.trim();if(!email)return toast("Nhập email vào ô đăng nhập trước.");try{await sendPasswordResetEmail(auth,email);toast("Đã gửi email đặt lại mật khẩu.");}catch(e){toast(friendly(e));}});
$("logoutBtn").addEventListener("click",()=>signOut(auth));
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;$("installBtn").classList.remove("hidden");});
$("installBtn").addEventListener("click",async()=>{if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$("installBtn").classList.add("hidden");});
if("serviceWorker" in navigator && location.protocol!=="file:") navigator.serviceWorker.register("./sw.js").catch(console.warn);

function listenStudent(){
 const q=query(collection(db,"attendance"),where("studentId","==",currentUser.uid),orderBy("createdAt","desc"));
 unsubs.push(onSnapshot(q,s=>{const rows=s.docs.map(d=>({id:d.id,...d.data()}));$("studentSessions").textContent=rows.filter(x=>x.status==="present"&&x.status!=="rejected").length;const fee=Number(currentProfile.feePerSession||0)*rows.filter(x=>x.status==="present"&&x.status!=="rejected").length;$("studentFee").textContent=money(fee);$("studentHistory").innerHTML=rows.length?rows.slice(0,15).map(x=>`<div class="list-item"><div><strong>${safe(x.sessionLabel||"Buổi học")}</strong><small>${safe(x.date||"")} · ${safe(x.note||"Không có ghi chú")}</small></div><span class="status ${x.status==="present"?"present":"excused"}">${x.status==="present"?"Có mặt":"Nghỉ có phép"}</span></div>`).join(""):`<p class="muted">Chưa có lịch sử điểm danh.</p>`;},e=>toast(friendly(e))));
}
function renderStudent(){
 $("studentWelcome").textContent=currentProfile.fullName;$("studentClassChip").textContent=currentProfile.className+" · "+currentProfile.school;
 $("studentSubject").textContent=currentProfile.subject;$("studentSchedule").textContent=currentProfile.schedule;
 $("todayDate").textContent=new Date().toLocaleDateString("vi-VN");
 $("studentProfile").innerHTML=[["Họ và tên",currentProfile.fullName],["Lớp",currentProfile.className],["Trường",currentProfile.school],["Phụ huynh",currentProfile.parentName],["Môn học",currentProfile.subject],["Lịch học",currentProfile.schedule],["Email",currentProfile.email]].map(([a,b])=>`<div class="profile-field"><small>${a}</small><strong>${safe(b)}</strong></div>`).join("");
 const sel=$("sessionSelect");sel.innerHTML=`<option value="${safe(currentProfile.subject)}">${safe(currentProfile.subject)} · ${safe(currentProfile.schedule)}</option>`;
}
$("attendanceForm").addEventListener("submit",async e=>{
 e.preventDefault();const date=dateKey(),sessionLabel=$("sessionSelect").value;
 try{
  const existing=await getDocs(query(collection(db,"attendance"),where("studentId","==",currentUser.uid),where("date","==",date),where("sessionLabel","==",sessionLabel)));
  if(!existing.empty)return toast("Bạn đã gửi xác nhận cho buổi học này hôm nay. Nếu nhầm, hãy liên hệ giáo viên.");
  await addDoc(collection(db,"attendance"),{studentId:currentUser.uid,studentName:currentProfile.fullName,sessionLabel,date,status:$("attendanceStatus").value,note:$("attendanceNote").value.trim(),createdAt:serverTimestamp()});
  $("attendanceNote").value="";toast("Đã gửi xác nhận điểm danh.");
 }catch(err){toast(friendly(err));}
});

function startAdmin(){
 listenAdminData();
 document.querySelectorAll("[data-admin-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-admin-tab]").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".admin-panel").forEach(x=>x.classList.toggle("hidden",x.id!=="admin-"+b.dataset.adminTab));});
 $("studentSearch").oninput=renderAdminStudents;$("attendanceFilterDate").value=dateKey();$("attendanceFilterDate").onchange=renderAdminAttendance;$("exportBtn").onclick=exportFees;
}
function listenAdminData(){
 unsubs.push(onSnapshot(collection(db,"users"),s=>{students=s.docs.map(d=>({uid:d.id,...d.data()})).filter(x=>x.role==="student");renderAdmin();},e=>toast(friendly(e))));
 unsubs.push(onSnapshot(query(collection(db,"attendance"),orderBy("createdAt","desc")),s=>{attendance=s.docs.map(d=>({id:d.id,...d.data()}));renderAdmin();},e=>toast(friendly(e))));
 unsubs.push(onSnapshot(query(collection(db,"notifications"),orderBy("createdAt","desc")),s=>{notifications=s.docs.map(d=>({id:d.id,...d.data()}));renderAdminNotifications();},e=>toast(friendly(e))));
}
function sessionsFor(uid){return attendance.filter(a=>a.studentId===uid&&a.status==="present").length}
function feeFor(s){return sessionsFor(s.uid)*Number(s.feePerSession||0)}
function renderAdmin(){
 const todayRows=attendance.filter(a=>a.date===dateKey());
 $("aStudents").textContent=students.length;$("aPresent").textContent=todayRows.filter(a=>a.status==="present").length;$("aExcused").textContent=todayRows.filter(a=>a.status==="excused").length;$("aFees").textContent=money(students.reduce((n,s)=>n+feeFor(s),0));
 renderAdminStudents();renderAdminAttendance();renderAdminGrades();renderAdminFees();
}
function renderAdminStudents(){
 const q=($("studentSearch").value||"").toLowerCase();const rows=students.filter(s=>(s.fullName+" "+s.className+" "+s.school).toLowerCase().includes(q));
 $("adminStudentsTable").innerHTML=rows.length?rows.map(s=>`<tr><td><div class="student-name">${safe(s.fullName)}</div><div class="sub">${safe(s.email)}</div></td><td>${safe(s.className)}<div class="sub">${safe(s.school)}</div></td><td>${safe(s.parentName)}</td><td>${safe(s.subject)}<div class="sub">${safe(s.schedule)}</div></td><td><input aria-label="Học phí mỗi buổi" type="number" min="0" step="1000" value="${Number(s.feePerSession||0)}" id="fee-${s.uid}" style="width:105px;padding:7px;border:1px solid #e7ecf4;border-radius:7px"></td><td><button class="action" onclick="saveFee('${s.uid}')">Lưu phí</button> <button class="action danger" onclick="removeStudent('${s.uid}')">Xóa</button></td></tr>`).join(""):`<tr><td colspan="6" class="muted">Chưa có học sinh.</td></tr>`;
}
window.saveFee=async uid=>{try{const n=Number($("fee-"+uid).value);if(n<0)throw Error("Học phí không hợp lệ");await updateDoc(doc(db,"users",uid),{feePerSession:n,updatedAt:serverTimestamp()});toast("Đã cập nhật học phí/buổi.");}catch(e){toast(friendly(e));}};
window.removeStudent=async uid=>{if(!confirm("Xóa hồ sơ học sinh? Lịch sử điểm danh sẽ được giữ lại để bảo toàn sổ sách."))return;try{await deleteDoc(doc(db,"users",uid));toast("Đã xóa hồ sơ.");}catch(e){toast(friendly(e));}};
function renderAdminAttendance(){
 const date=$("attendanceFilterDate").value||dateKey(),rows=attendance.filter(a=>a.date===date);
 $("adminAttendanceTable").innerHTML=rows.length?rows.map(a=>`<tr><td>${safe(a.studentName)}</td><td>${safe(a.sessionLabel)}</td><td>${safe(a.date)}</td><td><select id="att-${a.id}" style="padding:7px;border:1px solid #e7ecf4;border-radius:7px"><option value="present" ${a.status==="present"?"selected":""}>Có mặt</option><option value="excused" ${a.status==="excused"?"selected":""}>Nghỉ có phép</option><option value="rejected" ${a.status==="rejected"?"selected":""}>Không hợp lệ</option></select></td><td>${safe(a.note||"—")}</td><td><button class="action" onclick="saveAttendanceAdmin('${a.id}')">Lưu</button></td></tr>`).join(""):`<tr><td colspan="6" class="muted">Không có điểm danh ngày này.</td></tr>`;
}
window.saveAttendanceAdmin=async id=>{try{await updateDoc(doc(db,"attendance",id),{status:$("att-"+id).value,reviewedBy:currentUser.uid,reviewedAt:serverTimestamp()});toast("Đã cập nhật điểm danh.");}catch(e){toast(friendly(e));}};
function renderAdminGrades(){
 $("adminGradesTable").innerHTML=students.length?students.map(s=>`<tr><td>${safe(s.fullName)}<div class="sub">${safe(s.className)}</div></td><td>${safe(s.subject)}</td><td><input id="grade-${s.uid}" type="number" min="0" max="10" step=".1" value="${s.grade??""}" placeholder="—" style="width:90px;padding:7px;border:1px solid #e7ecf4;border-radius:7px"></td><td><input id="comment-${s.uid}" value="${safe(s.gradeComment||"")}" placeholder="Nhận xét" style="padding:7px;border:1px solid #e7ecf4;border-radius:7px"></td><td><button class="action" onclick="saveGrade('${s.uid}')">Lưu điểm</button></td></tr>`).join(""):`<tr><td colspan="5">Chưa có học sinh.</td></tr>`;
}
window.saveGrade=async uid=>{try{const v=$("grade-"+uid).value;if(v!==""&&(Number(v)<0||Number(v)>10))throw Error("Điểm phải từ 0 đến 10.");await updateDoc(doc(db,"users",uid),{grade:v===""?null:Number(v),gradeComment:$("comment-"+uid).value.trim(),updatedAt:serverTimestamp()});toast("Đã lưu điểm.");}catch(e){toast(friendly(e));}};
function renderAdminFees(){
 $("adminFeesTable").innerHTML=students.length?students.map(s=>`<tr><td>${safe(s.fullName)}<div class="sub">${safe(s.className)}</div></td><td>${sessionsFor(s.uid)}</td><td>${money(s.feePerSession)}</td><td><b>${money(feeFor(s))}</b></td><td><input id="paid-${s.uid}" type="number" min="0" value="${Number(s.paidAmount||0)}" style="width:110px;padding:7px;border:1px solid #e7ecf4;border-radius:7px"></td><td><button class="action" onclick="savePaid('${s.uid}')">Lưu đã thu</button></td></tr>`).join(""):`<tr><td colspan="6">Chưa có học sinh.</td></tr>`;
}
window.savePaid=async uid=>{try{const n=Number($("paid-"+uid).value);if(n<0)throw Error("Số tiền không hợp lệ.");await updateDoc(doc(db,"users",uid),{paidAmount:n,updatedAt:serverTimestamp()});toast("Đã cập nhật số tiền đã thu.");}catch(e){toast(friendly(e));}};
function renderAdminNotifications(){
 $("noticeCount").textContent=notifications.length;
 $("adminNotifications").innerHTML=notifications.length?notifications.slice(0,60).map(n=>`<div class="list-item"><div><strong>${safe(n.title||"Thông báo")}</strong><small>${safe(n.body||"")} · ${n.createdAt?.toDate?n.createdAt.toDate().toLocaleString("vi-VN"):""}</small></div><span class="status pending">${safe(n.type||"Thông báo")}</span></div>`).join(""):`<p class="muted">Chưa có thông báo.</p>`;
}
function exportFees(){
 const rows=[["Ho ten","Email","Lop","So buoi co mat","Don gia/buoi","Tong phai dong","Da thu","Con lai"]];
 students.forEach(s=>rows.push([s.fullName,s.email,s.className,sessionsFor(s.uid),s.feePerSession||0,feeFor(s),s.paidAmount||0,feeFor(s)-(s.paidAmount||0)]));
 const csv="\uFEFF"+rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="study-manager-hoc-phi.csv";a.click();URL.revokeObjectURL(a.href);
}
async function enablePush(){
 if(!("Notification" in window)||!("serviceWorker" in navigator)||!vapidKey||vapidKey.startsWith("THAY_"))return;
 if(!await isSupported())return;
 const permission=await Notification.requestPermission();if(permission!=="granted")return;
 const registration=await navigator.serviceWorker.ready,messaging=getMessaging(app);
 const token=await getToken(messaging,{vapidKey,serviceWorkerRegistration:registration});
 if(token)await setDoc(doc(db,"admins",currentUser.uid,"devices",token),{token,updatedAt:serverTimestamp()});
}

import {createRoot} from "react-dom/client";
import {MemoryRouter} from "react-router-dom";
import type {User} from "firebase/auth";
import AdminUsersPage from "../../src/modules/admin-users/AdminUsersPage";
import "../../src/shared/index.css";
const user={uid:"admin",getIdToken:async()=>"fixture-token"} as User;
createRoot(document.getElementById("root")!).render(<MemoryRouter><AdminUsersPage user={user} onMenu={()=>{}} onView={()=>{}} dark={false} onToggleDark={()=>{}}/></MemoryRouter>);

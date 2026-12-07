import {createRoot} from "react-dom/client";
import {MemoryRouter} from "react-router-dom";
import type {User} from "firebase/auth";
import SchoolTeamPanel from "../../src/modules/profile/components/SchoolTeamPanel";
import GuidedTour from "../../src/shared/components/GuidedTour";
import "../../src/shared/index.css";
createRoot(document.getElementById("root")!).render(<MemoryRouter initialEntries={["/finance/school-team"]}><h1 data-tour="page-title">สมาชิกโรงเรียน</h1><SchoolTeamPanel user={{uid:"fixture",getIdToken:async()=>"fixture"} as User}/><GuidedTour accountKey="school-team-fixture" autoStart={false}/></MemoryRouter>);

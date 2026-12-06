import { Link } from "react-router-dom";
import DowntimePanel from "../components/admin/DowntimePanel";
import TrafficChart from "../components/admin/TrafficChart";
import TrafficTerminal from "../components/admin/TrafficTerminal";
import { useAuth } from "../hooks/useAuth";
import "../styles/admin.css";

export default function Admin() {
  const { user } = useAuth();
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Admin</h1>
          <p className="muted">Signed in as {user?.email}</p>
        </div>
        <Link className="btn btn-ghost" to="/status">Public status page</Link>
      </header>

      <section>
        <div className="section-head"><h2>Traffic</h2></div>
        <TrafficChart />
      </section>

      <section>
        <div className="section-head"><h2>Live traffic</h2></div>
        <TrafficTerminal />
      </section>

      <section>
        <div className="section-head"><h2>Downtime and restarts</h2></div>
        <DowntimePanel />
      </section>
    </div>
  );
}

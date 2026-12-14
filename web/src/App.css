import { useState } from "react";
import { getToken, setToken } from "./api";
import Login from "./Login";
import ProfileForm from "./ProfileForm";
import Analyzer from "./Analyzer";

export default function App() {
  const [loggedIn, setLoggedIn] = useState(getToken() !== null);

  function logout() {
    setToken(null);
    setLoggedIn(false);
  }

  if (!loggedIn) {
    return <Login onLogin={() => setLoggedIn(true)} />;
  }

  return (
    <main className="container">
      <header className="topbar">
        <h1>jobfit</h1>
        <button className="link" onClick={logout}>Log out</button>
      </header>
      <ProfileForm />
      <Analyzer />
    </main>
  );
}
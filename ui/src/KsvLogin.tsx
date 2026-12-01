import { useState, type FormEvent } from "react";

// Signs in to the KSV API with the user's own account. The token stays in memory only.
export default function KsvLogin({ onToken }: { onToken: (t: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg("កំពុងចូល...");
    try {
      const res = await fetch("/p/ksv/api/auth/" + (challenge ? "mfa/verify" : "login/password"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(challenge ? { challengeId: challenge, code } : { email, password })
      });
      const j = await res.json().catch(() => ({}));
      if (j.token?.accessToken) {
        onToken(j.token.accessToken);
        setPassword(""); setCode(""); setChallenge(""); setOpen(true);
        setMsg("");
      } else if (j.result === "mfa_required") {
        setChallenge(j.mfaChallenge?.challengeId ?? "");
        setPassword("");
        setMsg("សូមបញ្ចូលកូដ MFA");
      } else setMsg(`ចូលមិនបាន (${res.status}) ${j.message ?? ""}`);
    } catch {
      setMsg("ភ្ជាប់ KSV API មិនបាន (ពិនិត្យថា ai កំពុងរត់ KSV :3000 និង KI UI :5179)");
    }
  };

  if (open) return (
    <p className="apic-sub">🔓 KSV បានដោះសោ (ប្រហែល ១៥ នាទី) — ចុច «ពិនិត្យ GET ទាំងអស់» ម្ដងទៀត{" "}
      <button className="apic-btn" onClick={() => { onToken(""); setOpen(false); }}>ចាក់សោវិញ</button></p>
  );
  return (
    <form className="apic-tools" onSubmit={submit}>
      {challenge ? (
        <input inputMode="numeric" placeholder="កូដ MFA" value={code} onChange={(e) => setCode(e.target.value)} />
      ) : (
        <>
          <input type="email" placeholder="KSV email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input type="password" placeholder="KSV password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </>
      )}
      <button className="apic-btn" type="submit" disabled={challenge ? !code.trim() : !email.trim() || !password}>🔓 ដោះសោ KSV</button>
      {msg && <span className="apic-sub">{msg}</span>}
    </form>
  );
}

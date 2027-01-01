import "../App.css";

export default function Privacy() {
  return (
    <main className="dashboard-page">
      <div className="dashboard-container">
        <a className="back-button" href="/">Back to SkillPath</a>
        <div className="question-card" style={{ textAlign: "left", maxWidth: "820px", margin: "24px auto" }}>
          <h1>Privacy and your data</h1>
          <p>SkillPath is a career exploration prototype. This notice describes the current application; it is not a final production privacy policy.</p>
          <div className="result-section"><h2>What is stored</h2><p>Account name, email, a password hash, session records, assessment answers, career reports and learning progress are stored in the application's database. Career recommendations are educational suggestions, not hiring predictions.</p></div>
          <div className="result-section"><h2>Browser storage</h2><p>A session cookie and account information support sign-in. Unsynced reports may temporarily remain in browser storage until their save is confirmed. Older browser copies may still be present; SkillPath does not display those as verified reports. Use a private browser session or a trusted device if sharing a computer, and log out when finished.</p></div>
          <div className="result-section"><h2>Career assistant and external services</h2><p>The local rule-based assistant does not send your chat messages to the backend. If enabled, the optional AI demo sends a selected fictional example to an external AI service. External learning links have their own privacy practices. Do not enter sensitive personal information in the assistant.</p></div>
          <div className="result-section"><h2>Manage your account</h2><p>Visit Profile to edit account information, change your password or request account deletion. Account deletion is intended to remove associated database records; old browser copies, backups and hosting logs may require separate handling. Do not clear browser storage if you have unconfirmed assessments.</p><a href="/profile" className="summary-edit">Open Profile</a></div>
          <div className="result-section"><h2>Before public use</h2><p>Hosting providers, retention periods, backup handling, the operator's contact details and applicable student privacy requirements must be finalized before public deployment. Use fictional accounts for development testing.</p></div>
        </div>
      </div>
    </main>
  );
}

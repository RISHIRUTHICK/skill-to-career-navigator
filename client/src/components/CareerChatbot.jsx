import { useRef, useState } from "react";
import { MessageCircle, Send, RefreshCw } from "lucide-react";
import { careerQuestions, getCareerChatReply } from "../utils/careerChat.js";
import { getLearningResources } from "../data/learningResources.js";
import "./CareerChatbot.css";

function CareerChatbot({ report = null }) {
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState([]);
  const [notice, setNotice] = useState("");
  const nextId = useRef(0);
  const inputRef = useRef(null);

  function ask(value) {
    const text = value.trim().slice(0, 240);
    if (!text) { setNotice("Enter a career question or choose a suggestion."); return; }
    const reply = getCareerChatReply(text, report, getLearningResources);
    const id = ++nextId.current;
    setTurns(previous => [...previous, { id, question: text, reply }].slice(-15));
    setQuestion("");
    setNotice("");
  }

  function clearChat() {
    setTurns([]);
    setQuestion("");
    setNotice("Conversation cleared.");
    inputRef.current?.focus();
  }

  return (
    <section className="question-card sp-chat" aria-labelledby="sp-chat-title">
      <div className="question-number"><MessageCircle size={18} /> CAREER ASSISTANT</div>
      <h2 id="sp-chat-title">Ask SkillPath</h2>
      <p className="question-description">Explore your saved career report with a local, rule-based assistant. This is not a generative AI chatbot.</p>
      <div className="sp-chat-suggestions" aria-label="Suggested questions">
        {careerQuestions.map(item => <button type="button" className="summary-edit" key={item.id} onClick={() => ask(item.text)}>{item.text}</button>)}
      </div>
      <div className="sp-chat-log" role="log" aria-label="Career conversation" aria-live="polite" aria-relevant="additions">
        {turns.length === 0 && <p className="sp-chat-empty">Choose a suggested question to get started.</p>}
        {turns.map(turn => (
          <div key={turn.id} className="sp-chat-turn">
            <div className="sp-chat-user"><strong>You</strong><p>{turn.question}</p></div>
            <div className="sp-chat-answer">
              <strong>SkillPath assistant</strong><p>{turn.reply.text}</p>
              {turn.reply.items.length > 0 && <ul>{turn.reply.items.map((item, index) => <li key={index}>{item}</li>)}</ul>}
              {turn.reply.links.length > 0 && <ul>{turn.reply.links.map((link, index) => <li key={index}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.title} (opens in a new tab)</a></li>)}</ul>}
            </div>
          </div>
        ))}
      </div>
      <form className="sp-chat-form" onSubmit={event => { event.preventDefault(); ask(question); }}>
        <label htmlFor="sp-chat-input">Your career question</label>
        <div className="sp-chat-input-row">
          <input ref={inputRef} id="sp-chat-input" value={question} onChange={event => setQuestion(event.target.value)} maxLength={240} autoComplete="off" placeholder="e.g. What should I learn next?" />
          <button className="continue-button" type="submit" disabled={!question.trim()}><Send size={17} /> Send</button>
        </div>
      </form>
      <div className="sp-chat-footer">
        <p className="question-description">Chat messages stay in this page's memory and are cleared when you leave or refresh. Do not enter private information. The assistant itself sends no network requests.</p>
        <button type="button" className="summary-edit" onClick={clearChat}><RefreshCw size={15} /> Clear chat</button>
      </div>
      {notice && <p role="status" className="question-description">{notice}</p>}
    </section>
  );
}
export default CareerChatbot;

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { ProfileForm } from "../account/ProfileForm";
import { me, type User } from "../lib/account";
import { faBolt, faCalendarCheck, faCircleQuestion, faClipboardCheck, faClockRotateLeft, faFileLines, faPlus, faUserPen, faUsers } from "../lib/icons";
import { ADAPTER_URL, calendarFile, deleteSpace, renameSpace, saveToken } from "../lib/api";
import { takePendingBrief } from "../lib/brief";
import { asText, giveFile, originalFile, readDocument, textFile } from "../lib/documents";
import { parseSlash } from "../lib/slash";
import { SpaceSocket, type SocketStatus } from "../lib/socket";
import type { ProjectDocument, Answer, CatchUp, Reflection } from "../lib/types";
import { CatchUpDialog } from "./CatchUpDialog";
import { Toast, type Notice, type NoticeKind } from "./Toast";
import { Chat } from "./Chat";
import { FirstSteps, SetupIcon, useSetup } from "./FirstSteps";
import { SourcesContext, SourcesPanel, type OpenSources } from "./WebSources";
import { ConnectDialog, DeleteDialog, Dialog, KickoffDialog, MemberDialog, ProfileDialog, ProjectSettingsDialog, type Profile } from "./Dialogs";
import type { MemberId } from "../lib/types";
import { PlanningDialog } from "./PlanDialogs";
import type { MilestoneEdit, NewTask, TaskEdit } from "./plan";
import { todayIso } from "./plan";
import { NewMilestoneDialog, NewTaskDialog, OwnersDialog, WaitsOnDialog } from "./QuickDialogs";
import { DecisionsPage, DependenciesPage, LibraryPage, MilestonesPage, ReflectionPage, TasksPage } from "./Pages";
import { QuickPanel, type QuickGroup } from "./QuickPanel";
import { Tour, tourSeen } from "./Tour";
import { Sidebar, type View } from "./Sidebar";
import { dotFor, emptySpace, nameOf, profileOf, reduce } from "./space";

const PAGE_TITLES: Record<View, string> = { chat: "Group chat", tasks: "Tasks", dependencies: "Dependencies", milestones: "Milestones", decisions: "Plan and decisions", library: "Library", reflection: "Reflection" };

const STATUS_TEXT: Partial<Record<SocketStatus, string>> = {
  connecting: "Connecting to your space…",
  closed: "Connection lost. Reconnecting…",
};

/** Below this width Quick access is a sheet over the chat, not a column beside it (see experience.css). */
const SHEET = "(max-width: 1100px)";
const asSheet = () => typeof matchMedia === "function" && matchMedia(SHEET).matches;

/** Whether the member left Quick access open on a wide screen, last time, in this browser. */
const QUICK_KEY = "cadence:quick";
function quickRemembered(): boolean {
  try { return localStorage.getItem(QUICK_KEY) === "open"; } catch { return false; }
}
function rememberQuick(open: boolean) {
  try { localStorage.setItem(QUICK_KEY, open ? "open" : "closed"); } catch { /* private mode: nothing to remember */ }
}

/** Whether Quick access is a sheet right now; follows the window (a rotated tablet, a resized browser). */
function useSheet(): boolean {
  const [sheet, setSheet] = useState(asSheet);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const query = matchMedia(SHEET);
    const change = () => setSheet(query.matches);
    query.addEventListener?.("change", change);
    return () => query.removeEventListener?.("change", change);
  }, []);
  return sheet;
}

/**
 * The console, chat first: the space on the left, the group chat in the
 * middle, Quick access on the right. The plan is memory, not the reason to
 * open Cadence: its pages are on the left, and the right-hand panel holds only
 * the shortcuts that work from any page (what to ask Cadence, the dates, the
 * member's own profile). Tutor feedback, 18 Nov: "you can start without
 * showing the plan"; "so much happening at once".
 */
export function Console({ token, onLeave }: { token: string; onLeave: () => void }) {
  const [space, dispatch] = useReducer(reduce, emptySpace);
  const [status, setStatus] = useState<SocketStatus>("connecting");
  // Quick access: a column on wide screens, a sheet on narrow ones. Closed at
  // first (v4.1, 07/12: the chat gets the room); on wide screens the member's
  // choice is remembered in this browser.
  const sheet = useSheet();
  const [quickOpen, setQuickOpen] = useState(() => !sheet && quickRemembered());
  // Crossing the breakpoint resets it: a column that turns into a sheet closes, so it never covers the page by surprise.
  useEffect(() => setQuickOpen(!sheet && quickRemembered()), [sheet]);
  useEffect(() => { if (!sheet) rememberQuick(quickOpen); }, [quickOpen, sheet]);
  const quickButton = useRef<HTMLButtonElement>(null);
  // The page beside the chat: the chat is where a space opens.
  const [view, setView] = useState<View>("chat");
  const [dialog, setDialog] = useState<"kickoff" | "profile" | "planning" | "owners" | "delete" | "catchup" | "newtask" | "newmilestone" | "link" | "connect" | "settings" | "member" | null>(null);
  // The teammate whose profile popup is open.
  const [memberId, setMemberId] = useState<MemberId | null>(null);
  // The guided tour: shown once per space in this browser, and again from the quick actions.
  const [touring, setTouring] = useState(false);
  const [pages, setPages] = useState<OpenSources | null>(null);
  const setup = useSetup(space.group?.inviteCode ?? "");
  // The task the "Link tasks" popup opens on (null: the member chooses).
  const [linkTask, setLinkTask] = useState<string | null>(null);
  // Short answers to commands (check-in "on track", task updates), shown in the page's bar.
  const [notice, setNotice] = useState<Notice | null>(null);
  const notify = useCallback((text: string | null, kind: NoticeKind = "answer") => setNotice(text ? { text, kind } : null), []);
  const socket = useRef<SpaceSocket | null>(null);
  // The logged-in person (null: a guest of this space, as before accounts).
  const [user, setUser] = useState<User | null>(null);
  const [caught, setCaught] = useState<{ summary: string; catchup: CatchUp | null }>({ summary: "", catchup: null });

  useEffect(() => {
    void me().then((account) => setUser(account?.user ?? null));
  }, []);

  useEffect(() => {
    const s = new SpaceSocket(token, dispatch, setStatus);
    socket.current = s;
    s.open();
    return () => s.close();
  }, [token]);

  const ask = useCallback(async (frame: Parameters<SpaceSocket["ask"]>[0]): Promise<Answer> => {
    if (!socket.current) return { type: "notice", ok: false, text: "Not connected." };
    return socket.current.ask(frame);
  }, []);

  useEffect(() => {
    if (status === "open") void ask({ type: "command", command: "state" });
  }, [status, ask]);

  // The brief written while creating the space (description and documents) goes to Cadence once,
  // as the usual kickoff: Cadence answers with a card the group confirms.
  useEffect(() => {
    if (status !== "open") return;
    const brief = takePendingBrief(token);
    if (!brief) return;
    notify("Cadence is reading your project brief…", "working");
    void ask({ type: "command", command: "kickoff", args: { ...brief } }).then((answer) =>
      answer.ok
        ? notify("Cadence read your brief. Its proposal is a card in the chat: read it with your group, then confirm it.", "done")
        : notify(answer.type === "notice" ? answer.text : "Cadence could not read the brief. Paste it again from the setup card.", "problem"),
    );
  }, [status, token, ask, notify]);

  // The first space this browser opens shows the tour, once the space is loaded.
  const room = space.group?.inviteCode ?? "";
  useEffect(() => {
    if (room && !tourSeen()) setTouring(true);
  }, [room]);

  // Render's free plan stops a server that gets no request for 15 minutes,
  // and an open chat sends none by itself. A small request every few minutes
  // while someone has the space open keeps it awake.
  useEffect(() => {
    const ping = () => {
      if (document.visibilityState === "visible") void fetch(`${ADAPTER_URL}/api/health`, { cache: "no-store" }).catch(() => undefined);
    };
    const timer = window.setInterval(ping, 4 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (status === "unauthorized") {
      saveToken(null);
      onLeave();
    }
  }, [status, onLeave]);

  const leave = () => {
    saveToken(null);
    onLeave();
  };

  // A popup that asks Cadence for something closes as soon as its button is
  // pressed (21/11: "Find owners" stayed open for the 10-30 s the answer takes,
  // over the chat where the card arrives). A line above the chat says Cadence is
  // working. If Cadence refuses, the popup opens again with what was typed.
  const kickoff = async (text: string) => {
    setDialog(null);
    notify("Cadence is reading the assignment…", "working");
    const answer = await ask({ type: "command", command: "kickoff", args: { text } });
    notify(null);
    if (answer.ok) return null;
    setDialog("kickoff");
    return answer.type === "notice" ? answer.text : "Cadence could not read the assignment.";
  };

  const planning = async (text: string) => {
    const answer = await ask({ type: "command", command: "planning", args: { text } });
    if (answer.ok) {
      setDialog(null);
      return null;
    }
    return answer.type === "notice" ? answer.text : "Cadence could not read the tasks.";
  };

  /** The planning list: owners the group chose are kept, Cadence suggests the others. */
  const planningList = async (items: NewTask[]) => {
    setDialog(null);
    notify("Cadence is reading the tasks…", "working");
    const answer = await ask({
      type: "command",
      command: "planning",
      args: { items: items.map((i) => ({ title: i.title, owner_id: i.owner, due_date: i.due })) },
    });
    notify(null);
    if (answer.ok) return null;
    setDialog("planning");
    return answer.type === "notice" ? answer.text : "Cadence could not read the tasks.";
  };

  /** A member changes a task by hand (done, owner, date, removal). A refusal is shown above the chat. */
  const editTask = async (task: string, edit: TaskEdit) => {
    const args: Record<string, unknown> = { task };
    if (edit.status !== undefined) args.status = edit.status;
    if (edit.owner !== undefined) args.owner = edit.owner ?? "";
    if (edit.due !== undefined) args.due = edit.due ?? "";
    if (edit.title !== undefined) args.title = edit.title;
    if (edit.description !== undefined) args.description = edit.description;
    if (edit.waitsOn !== undefined) args.depends_on = edit.waitsOn;
    if (edit.progress !== undefined) args.progress = edit.progress;
    if (edit.remove) args.remove = true;
    const answer = await ask({ type: "command", command: "task", args });
    if (!answer.ok && answer.type === "notice") notify(answer.text, "problem");
  };

  /** The "Link tasks" popup: it closes only when the server accepted the list (a loop is refused there). */
  const saveWaitsOn = async (task: string, waitsOn: string[]) => {
    const answer = await ask({ type: "command", command: "task", args: { task, depends_on: waitsOn } });
    if (!answer.ok) return answer.type === "notice" ? answer.text : "The links were not saved.";
    setDialog(null);
    if (answer.type === "notice") notify(answer.text, answer.ok ? "done" : "problem");
    return null;
  };

  /** Drawn on the board: `to` now waits on `from` too (the server refuses a loop and says why). */
  const connect = async (from: string, to: string) => {
    const waiting = space.state?.tasks?.find((t) => t.task_id === to);
    if (!waiting || waiting.depends_on?.includes(from)) return;
    const error = await saveWaitsOn(to, [...(waiting.depends_on ?? []), from]);
    if (error) notify(error, "problem");
  };

  /** Pulled off the board: `to` stops waiting on `from`. */
  const disconnect = async (from: string, to: string) => {
    const waiting = space.state?.tasks?.find((t) => t.task_id === to);
    if (!waiting?.depends_on?.includes(from)) return;
    const error = await saveWaitsOn(to, waiting.depends_on.filter((d) => d !== from));
    if (error) notify(error, "problem");
  };

  const addTask = async (task: NewTask) => {
    const args: Record<string, unknown> = { add: task.title, owner: task.owner ?? "", due: task.due ?? "" };
    if (task.description) args.description = task.description;
    if (task.waitsOn?.length) args.depends_on = task.waitsOn;
    const answer = await ask({ type: "command", command: "task", args });
    return answer.ok ? null : answer.type === "notice" ? answer.text : "The task was not added.";
  };

  /** The "New task" popup: it closes only when the server accepted the task. */
  const createTask = async (task: NewTask) => {
    const error = await addTask(task);
    if (!error) {
      setDialog(null);
      notify(`Task added: “${task.title}”.`, "done");
    }
    return error;
  };

  const editMilestone = async (edit: MilestoneEdit) => {
    const args: Record<string, unknown> = "add" in edit ? { add: edit.add, due: edit.due ?? "" } : { milestone: edit.milestone };
    if (!("add" in edit)) {
      if (edit.title !== undefined) args.title = edit.title;
      if (edit.due !== undefined) args.due = edit.due ?? "";
      if (edit.remove) args.remove = true;
    }
    const answer = await ask({ type: "command", command: "milestone", args });
    return answer.ok ? null : answer.type === "notice" ? answer.text : "The milestone was not changed.";
  };

  /** The "New milestone" popup: it closes only when the server accepted the milestone. */
  const createMilestone = async (edit: MilestoneEdit) => {
    const error = await editMilestone(edit);
    if (!error && "add" in edit) {
      setDialog(null);
      notify(`Milestone added: “${edit.add}”.`, "done");
    }
    return error;
  };

  const checkin = async () => {
    notify("Cadence is comparing the plan with the dates…", "working");
    const answer = await ask({ type: "command", command: "checkin" });
    notify(answer.type === "notice" ? answer.text : null, answer.ok ? "answer" : "problem");
  };

  /** The catch-up since the last visit, or since a day the member picks (YYYY-MM-DD, from its midnight). */
  const catchUp = async (fromDay: string | null = null) => {
    setCaught({ summary: "", catchup: null });
    setDialog("catchup");
    const args: Record<string, unknown> = { peek: true, recap: true };
    if (fromDay) args.since = new Date(`${fromDay}T00:00:00`).getTime() / 1000;
    const answer = await ask({ type: "command", command: "catchup", args });
    setCaught(answer.type === "notice" ? { summary: answer.text, catchup: answer.catchup ?? null } : { summary: "No answer.", catchup: null });
  };

  /** Closing the catch-up: the next one starts from now (opening it only peeks). */
  const closeCatchUp = () => {
    setDialog(null);
    void ask({ type: "command", command: "catchup", args: { seen: true } });
  };

  /** A personal code to be the same member on Discord or Slack (the server's "me" command). */
  const personalCode = async () => {
    const answer = await ask({ type: "command", command: "me" });
    return answer.type === "notice" ? answer.text : "No code could be made. Try again in a moment.";
  };

  /** Find owners: Cadence proposes an owner for every open task with none, as one card. */
  const findOwners = async () => {
    setDialog(null);
    notify("Cadence is looking at who could take each task…", "working");
    const answer = await ask({ type: "command", command: "planning", args: { owners: true } });
    // Nothing was typed in this popup: a refusal is said above the chat, the popup stays closed.
    notify(answer.type === "notice" ? answer.text : answer.ok ? null : "Cadence could not suggest owners.", answer.ok ? "answer" : "problem");
    return null;
  };

  /** Add to my calendar: a .ics file the browser saves, to import in Outlook, Google or Apple Calendar. */
  const downloadCalendar = async () => {
    try {
      const file = await calendarFile(token);
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${(space.group?.name ?? "cadence").replace(/[^\w-]+/g, "-").toLowerCase()}.ics`;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify("Calendar file saved. Open it, or import it in Outlook, Google or Apple Calendar: it has the milestones and your tasks.", "done");
    } catch (error) {
      notify(error instanceof Error ? error.message : "The calendar file could not be made.", "problem");
    }
  };

  /** Project settings > Documents: a file is read here and becomes project context; the Library keeps it. */
  const addDocument = async (file: File) => {
    try {
      const read = await readDocument(token, file);
      const answer = await ask({ type: "command", command: "document", args: { add: { name: read.name, text: read.text, file: read.file } } });
      return answer.ok ? null : answer.type === "notice" ? answer.text : "The document was not added.";
    } catch (error) {
      return error instanceof Error ? error.message : "The document could not be read.";
    }
  };

  const removeDocument = async (documentId: string) => {
    const answer = await ask({ type: "command", command: "document", args: { remove: documentId } });
    return answer.ok ? null : answer.type === "notice" ? answer.text : "The document was not removed.";
  };

  /** The original file, or the text Cadence kept when there is none. */
  const giveDocument = (d: ProjectDocument, how: "open" | "save") => d.file
    ? giveFile(d, how, () => originalFile(token, d.document_id))
    : giveFile({ name: asText(d.name) }, how, async () => {
      const answer = await ask({ type: "command", command: "document", args: { read: d.document_id } });
      if (answer.type !== "notice" || !answer.ok) throw new Error((answer.type === "notice" && answer.text) || "The text could not be read.");
      return textFile(answer.text);
    });

  /** The Reflection page asks for one week (a day in it); Cadence may sum up the topics, so it can take a moment. */
  const loadReflection = async (week: string): Promise<Reflection | string> => {
    const answer = await ask({ type: "command", command: "reflection", args: { week } });
    if (answer.type === "notice" && answer.reflection) return answer.reflection;
    return answer.type === "notice" && answer.text ? answer.text : "Cadence could not look at this week.";
  };

  const taskStatus = async (task: string, status: string) => {
    const answer = await ask({ type: "command", command: "task", args: { task, status } });
    if (!answer.ok && answer.type === "notice") notify(answer.text, "problem");
  };

  const why = async (question: string) => {
    const answer = await ask({ type: "command", command: "ask", args: { question } });
    return answer.type === "notice" ? answer.text : "No answer.";
  };

  /** The language of everything Cadence writes for this group ("" = it follows the chat). */
  const setLanguage = async (language: string) => {
    const answer = await ask({ type: "command", command: "language", args: { language: language || "auto" } });
    if (answer.type === "notice") notify(answer.text, answer.ok ? "done" : "problem");
  };

  /** A member rewrites the goal and deliverables: it becomes a card to confirm in the chat. */
  const editCharter = async (goal: string, deliverables: string[]) => {
    const answer = await ask({ type: "command", command: "charter", args: { goal, deliverables } });
    if (answer.ok) {
      notify("Your change is a card in the chat: it is saved when a member confirms it.", "done");
      return null;
    }
    return answer.type === "notice" ? answer.text : "The goal was not changed.";
  };

  // A "/..." line typed in the chat (lib/slash.ts): the same actions as the buttons.
  const runSlash = async (text: string) => {
    const slash = parseSlash(text);
    if (!slash) return;
    if (slash.kind === "say") return notify(slash.text);
    if (slash.kind === "task") return void taskStatus(slash.task, slash.status);
    if (slash.kind === "addtask") {
      const error = await addTask({ title: slash.title, owner: null, due: null });
      return error ? notify(error, "problem") : notify(`Task added: “${slash.title}”.`, "done");
    }
    switch (slash.name) {
      case "kickoff":
        if (!slash.rest) return setDialog("kickoff");
        notify("Cadence is reading the assignment…", "working");
        return notify(await kickoff(slash.rest), "problem");
      case "planning":
        if (!slash.rest) return setDialog("planning");
        notify("Cadence is planning the tasks…", "working");
        return notify(await planning(slash.rest.split(/[\n;]/).map((t) => t.trim()).filter(Boolean).join("\n")), "problem");
      case "checkin":
        return void checkin();
      case "catchup":
        return void catchUp();
      case "why":
        return notify(await why(slash.rest));
      case "ask": {
        // Answered from what is saved (plan, dates, decisions), with its source.
        const answer = await ask({ type: "command", command: "ask", args: { question: slash.rest } });
        return notify(answer.type === "notice" ? answer.text : "No answer.");
      }
      case "plan":
        return setView("decisions");
      case "profile":
        return setDialog("profile");
      case "language":
        return void setLanguage(slash.rest.toLowerCase());
    }
  };

  /** Project settings: a new name; every open tab hears it from the adapter ("group" event). */
  const rename = (name: string) => renameSpace(token, name);

  const removeSpace = async (confirm: string) => {
    const error = await deleteSpace(token, confirm);
    if (!error) leave();
    return error;
  };

  const saveProfile = async (profile: Profile) => {
    const answer = await ask({ type: "command", command: "profile", args: profile });
    return answer.ok ? null : answer.type === "notice" ? answer.text : "Profile not saved.";
  };

  // The pages behind an answer take the place of Quick access while they are open; only the chat has them.
  useEffect(() => setPages(null), [view]);
  const closePages = () => {
    const opener = pages && document.getElementById(pages.id);
    setPages(null);
    requestAnimationFrame(() => opener?.focus()); // once the page behind a sheet is no longer inert
  };
  // As a sheet, Quick access is modal in effect: focus moves into it, and the page behind it is inert.
  const sheetOpen = (quickOpen || pages !== null) && sheet;
  useEffect(() => {
    if (sheetOpen) document.querySelector<HTMLElement>("#quick .quick__close")?.focus();
  }, [sheetOpen]);

  // A shortcut on a sheet closes the sheet first, so its answer or popup is not hidden behind it.
  const go = (fn: () => void) => () => {
    if (sheet) setQuickOpen(false);
    fn();
  };
  const closeQuick = () => {
    setQuickOpen(false);
    quickButton.current?.focus();
  };
  const tasks = space.state?.tasks ?? [];
  const ownerless = tasks.filter((t) => !t.owner_id && t.status !== "done").length;
  // Matteo, 20/11: only the actions that matter and work, nothing repeated from the pages.
  const quick: QuickGroup[] = [
    {
      key: "cadence",
      title: "Ask Cadence",
      note: "Cadence steps in on its own. These are for when you want it now.",
      tone: "cadence",
      entries: [
        { key: "catchup", label: "Catch up", about: "What changed while you were away: chat, decisions, tasks.", icon: faClockRotateLeft, run: go(() => void catchUp()) },
        { key: "checkin", label: "Check-in", about: "Compare the plan with the dates and see what slips.", icon: faClipboardCheck, run: go(() => void checkin()) },
        { key: "kickoff", label: "Paste the assignment", about: "Cadence proposes the goal, deliverables and milestones.", icon: faFileLines, run: go(() => setDialog("kickoff")) },
        { key: "owners", label: "Find owners", about: "Shows every task with no owner; Cadence proposes who could take each.", icon: faUsers, badge: ownerless || undefined, run: go(() => setDialog("owners")) },
      ],
    },
    {
      key: "plan",
      title: "Your plan",
      entries: [
        { key: "newtask", label: "New task", about: "Add a task; Cadence checks whether it waits on another one.", icon: faPlus, run: go(() => setDialog("newtask")) },
        { key: "calendar", label: "Add to my calendar", about: "A file for Outlook, Google or Apple Calendar: milestones and your tasks.", icon: faCalendarCheck, run: go(() => void downloadCalendar()) },
      ],
    },
  ];

  const guide = {
    state: space.state,
    me: space.me?.id ?? null,
    memberCount: space.members.length,
    charterCard: Object.values(space.proposals).find((p) => p.kind === "charter" && p.status === "pending")?.proposal_id ?? null,
    setup,
  };

  return (
    <div className={`console${quickOpen || pages ? "" : " console--no-quick"}`}>
      <a href="#composer-input" className="skip">Skip to the message box</a>
      <Sidebar inert={sheetOpen} space={space} view={view} onView={setView} onLeave={leave} onSettings={() => setDialog("settings")} onMember={(id) => { setMemberId(id); setDialog("member"); }} onConnect={() => setDialog("connect")} />
      <main className="console__main" inert={sheetOpen}>
        <header className="console__bar">
          <h2 className="console__title">{PAGE_TITLES[view]}</h2>
          {/* In the empty part of the bar, between the title and the buttons: it covers neither them nor the page's own. */}
          <div className="console__news">
            {notice && <Toast key={notice.text} {...notice} onClose={() => notify(null)} />}
          </div>
          <div className="console__tools">
            <SetupIcon {...guide} onOpen={() => setView("chat")} />
            {/* Two quiet icon buttons, named for screen readers and on hover; Quick access keeps its word. */}
            <button className="icon-btn console__icon" title="Your profile" onClick={() => setDialog("profile")}>
              <FontAwesomeIcon icon={faUserPen} /><span className="sr-only">Your profile</span>
            </button>
            <button className="icon-btn console__icon" title="Tour: how this space works" onClick={() => { setView("chat"); setTouring(true); }}>
              <FontAwesomeIcon icon={faCircleQuestion} /><span className="sr-only">Tour</span>
            </button>
            <button ref={quickButton} className="btn btn--soft btn--small" aria-expanded={quickOpen && !pages} aria-controls="quick" data-tour={quickOpen && !pages ? undefined : "rail"} onClick={() => { setPages(null); setQuickOpen(!quickOpen || pages !== null); }}>
              <FontAwesomeIcon icon={faBolt} /> Quick access
            </button>
          </div>
          {(space.coordinator === "unavailable" || STATUS_TEXT[status]) && (
            <div className="console__notices">
              {space.coordinator === "unavailable" && (
                <p className="banner banner--warn" role="status">Cadence is not available right now. The chat still works.</p>
              )}
              {STATUS_TEXT[status] && <p className="banner" role="status">{STATUS_TEXT[status]}</p>}
            </div>
          )}
        </header>
        {view === "chat" && (
          <SourcesContext value={{ openId: pages?.id ?? null, toggle: (next) => (pages?.id === next.id ? closePages() : setPages(next)) }}>
          <div className="talk">
            <FirstSteps
              {...guide}
              inviteCode={space.group?.inviteCode ?? ""}
              onProfile={() => setDialog("profile")}
              onBrief={() => setDialog("kickoff")}
            />
            <Chat
              space={space}
              disabled={status !== "open"}
              onCommand={(text) => void runSlash(text)} onSay={(text, files) => socket.current?.say(text, files)}
              onRead={(file) => readDocument(token, file, true)}
              onAnswer={(proposalId, click) => ask({ type: "click", proposalId, ...click })}
            />
          </div>
          </SourcesContext>
        )}
        {view === "tasks" && (
          <TasksPage
            tasks={tasks}
            members={space.members}
            today={todayIso()}
            me={space.me?.id ?? null}
            nameOf={(id) => nameOf(id, space)}
            onTask={(taskId, edit) => void editTask(taskId, edit)}
            onNew={() => setDialog("newtask")}
            onLink={(taskId) => { setLinkTask(taskId); setDialog("link"); }}
          />
        )}
        {view === "decisions" && <DecisionsPage state={space.state} nameOf={(id) => nameOf(id, space)} onPlan={() => setDialog("settings")} />}
        {view === "library" && <LibraryPage documents={space.state?.documents ?? []} members={space.members} onAdd={addDocument} onRemove={removeDocument} onFile={giveDocument} />}
        {view === "dependencies" && (
          <DependenciesPage
            tasks={tasks}
            proposals={Object.values(space.proposals)}
            nameOf={(id) => nameOf(id, space)}
            onNew={() => setDialog("newtask")}
            onLink={(taskId) => { setLinkTask(taskId); setDialog("link"); }}
            onConnect={(from, to) => void connect(from, to)}
            onDisconnect={(from, to) => void disconnect(from, to)}
            onAnswer={(proposalId, action) => void ask({ type: "click", proposalId, action })}
          />
        )}
        {view === "milestones" && <MilestonesPage milestones={space.state?.milestones ?? []} today={todayIso()} onMilestone={editMilestone} onNew={() => setDialog("newmilestone")} />}
        {view === "reflection" && <ReflectionPage state={space.state} today={todayIso()} nameOf={(id) => nameOf(id, space)} onLoad={loadReflection} />}
      </main>
      {pages && (
        <>
          <div className="quick__scrim" aria-hidden="true" onClick={closePages} />
          <SourcesPanel pages={pages} onClose={closePages} />
        </>
      )}
      {quickOpen && !pages && (
        <>
          <div className="quick__scrim" aria-hidden="true" onClick={closeQuick} />
          <QuickPanel groups={quick} onClose={closeQuick} />
        </>
      )}
      {touring && view === "chat" && <Tour onClose={() => { setTouring(false); document.getElementById("composer-input")?.focus(); }} />}
      <ConnectDialog open={dialog === "connect"} code={room} linked={space.state?.channels ?? []} onClose={() => setDialog(null)} onPersonalCode={personalCode} displayName={user?.displayName} />
      <ProjectSettingsDialog
        open={dialog === "settings"}
        name={space.group?.name ?? ""}
        goal={space.state?.charter?.goal ?? ""}
        deliverables={space.state?.charter?.deliverables ?? []}
        language={space.state?.language ?? ""}
        documents={space.state?.documents ?? []}
        onAddDocument={addDocument}
        onRemoveDocument={removeDocument}
        onRename={rename}
        onCharter={editCharter}
        onLanguage={(language) => void setLanguage(language)}
        onConnect={() => setDialog("connect")}
        onDelete={() => setDialog("delete")}
        // Closing because another popup opened (Delete, Connect) must not cancel that popup.
        onClose={() => setDialog((d) => (d === "settings" ? null : d))}
      />
      <MemberDialog
        open={dialog === "member"}
        member={space.members.find((m) => String(m.id) === String(memberId)) ?? null}
        profile={memberId !== null ? profileOf(memberId, space.state) : undefined}
        color={memberId !== null ? dotFor(memberId, space.members) : "var(--ink3)"}
        isMe={memberId !== null && String(memberId) === String(space.me?.id)}
        onEditProfile={() => setDialog("profile")}
        onClose={() => setDialog((d) => (d === "member" ? null : d))}
      />
      <KickoffDialog open={dialog === "kickoff"} onClose={() => setDialog(null)} onSend={kickoff} onRead={(file) => readDocument(token, file)} />
      {user ? (
        // Logged in: the profile is the account's, saved once for every space.
        <Dialog open={dialog === "profile"} title="Your profile" onClose={() => setDialog(null)}>
          <ProfileForm user={user} onSaved={setUser} onCancel={() => setDialog(null)} />
        </Dialog>
      ) : (
        <ProfileDialog open={dialog === "profile"} onClose={() => setDialog(null)} onSave={saveProfile} />
      )}
      <CatchUpDialog key={dialog === "catchup" ? "open" : "closed"} open={dialog === "catchup"} summary={caught.summary} catchup={caught.catchup} inviteCode={space.group?.inviteCode ?? ""} nameOf={(id) => nameOf(id, space)} onSince={(d) => void catchUp(d)} onClose={closeCatchUp} />
      <OwnersDialog open={dialog === "owners"} tasks={tasks} onClose={() => setDialog(null)} onFind={findOwners} />
      <PlanningDialog open={dialog === "planning"} members={space.members} onClose={() => setDialog(null)} onSend={planningList} />
      <NewTaskDialog open={dialog === "newtask"} tasks={space.state?.tasks ?? []} members={space.members} onClose={() => setDialog(null)} onCreate={createTask} />
      <WaitsOnDialog open={dialog === "link"} tasks={space.state?.tasks ?? []} taskId={linkTask} onClose={() => setDialog(null)} onSave={saveWaitsOn} />
      <NewMilestoneDialog open={dialog === "newmilestone"} onClose={() => setDialog(null)} onCreate={createMilestone} />
      <DeleteDialog open={dialog === "delete"} spaceName={space.group?.name ?? ""} onClose={() => setDialog(null)} onDelete={removeSpace} />
    </div>
  );
}

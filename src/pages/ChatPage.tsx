
import {
  FormEvent,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  LogOut,
  MessageCircle,
  Search,
  Send,
  Users,
} from "lucide-react";

import { api } from "../services/api";
import {
  connectSocket,
  disconnectSocket,
} from "../services/socket";

import { useAuthStore } from "../store/authStore";

import type {
  Chat,
  Message,
  User,
} from "../types";

function sortUsers(users: User[]) {
  return [...users].sort((a, b) => {
    if (Boolean(a.isOnline) !== Boolean(b.isOnline)) {
      return a.isOnline ? -1 : 1;
    }

    return a.username.localeCompare(b.username);
  });
}

export default function ChatPage() {

  const { token, user, logout } = useAuthStore();

  const [chats, setChats] = useState<Chat[]>([]);
  const [selected, setSelected] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);

  const [people, setPeople] = useState<User[]>([]);

  const [query, setQuery] = useState("");
  const [content, setContent] = useState("");

  const [error, setError] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(false);

  const onlineCount = people.filter(
    (person) => person.isOnline
  ).length;

  const title = useMemo(() => {
    return selected?.isGroupChat
      ? selected.chatName || "Group conversation"
      : selected?.members.find(
          (member) => member._id !== user?._id
        )?.username || "Conversation";
  }, [selected, user]);

  // Fetch registered users
  async function loadPeople(search = "") {

    try {
      setLoadingUsers(true);

      const suffix = search.trim()
        ? `?search=${encodeURIComponent(search.trim())}`
        : "";

      const response = await api.get(`/users${suffix}`);

      setPeople(
        sortUsers(response.data.users || [])
      );

    } catch (requestError) {
      console.error(
        "Could not load registered users:",
        requestError
      );

      setError("Could not load registered users.");

    } finally {
      setLoadingUsers(false);
    }
  }

  // Fetch recent conversations
  async function loadChats() {
    try {
      const response = await api.get("/chats");

      setChats(response.data.chats || []);

    } catch (requestError) {
      console.error("Could not load chats:", requestError);
      setError("Could not load chats.");
    }
  }

  // Socket connection and online/offline listeners
  useEffect(() => {

    if (!token) return;

    const socket = connectSocket(token);

    void loadChats();
    void loadPeople();

    const handleUserOnline = (
      payload: { userId: string }
    ) => {

      setPeople((old) => {
        const exists = old.some(
          (person) => person._id === payload.userId
        );

        if (!exists) {
          // Refresh list to include users not previously loaded
          void loadPeople(query);
          return old;
        }

        return sortUsers(
          old.map((person) =>
            person._id === payload.userId
              ? {
                  ...person,
                  isOnline: true,
                  lastSeen: null,
                }
              : person
          )
        );
      });
    };

    const handleUserOffline = (
      payload: {
        userId: string;
        lastSeen?: string;
      }
    ) => {

      setPeople((old) =>
        sortUsers(
          old.map((person) =>
            person._id === payload.userId
              ? {
                  ...person,
                  isOnline: false,
                  lastSeen:
                    payload.lastSeen ||
                    new Date().toISOString(),
                }
              : person
          )
        )
      );
    };

    socket.on("user_online", handleUserOnline);
    socket.on("user_offline", handleUserOffline);

    return () => {
      socket.off("user_online", handleUserOnline);
      socket.off("user_offline", handleUserOffline);

      disconnectSocket();
    };

  }, [token]);

  // Listen for incoming messages
  useEffect(() => {

    if (!token) return;

    const socket = connectSocket(token);

    const handleNewMessage = (message: Message) => {

      if (selected?._id === message.chat) {
        setMessages((old) =>
          old.some((item) => item._id === message._id)
            ? old
            : [...old, message]
        );
      }

      void loadChats();
    };

    socket.on("new_message", handleNewMessage);

    return () => {
      socket.off("new_message", handleNewMessage);
    };

  }, [token, selected?._id]);

  // Load selected chat messages
  useEffect(() => {

    if (!selected) {
      setMessages([]);
      return;
    }

    let cancelled = false;

    api.get(`/messages/${selected._id}`)
      .then((response) => {
        if (!cancelled) {
          setMessages(response.data.messages || []);
        }
      })
      .catch((requestError) => {
        console.error("Could not load messages:", requestError);

        if (!cancelled) {
          setError("Could not load messages.");
        }
      });

    const socket = connectSocket(token || "");

    socket.emit("join_chat", selected._id);

    return () => {
      cancelled = true;
      socket.emit("leave_chat", selected._id);
    };

  }, [selected?._id, token]);

  // Search registered users
  async function searchUsers(value: string) {

    setQuery(value);

    if (value.trim().length === 0) {
      await loadPeople();
      return;
    }

    if (value.trim().length < 2) {
      return;
    }

    await loadPeople(value);
  }

  // Start conversation
  async function startChat(person: User) {

    try {
      const response = await api.post("/chats", {
        userId: person._id,
      });

      const chat: Chat = response.data.chat;

      setChats((old) => [
        chat,
        ...old.filter((item) => item._id !== chat._id),
      ]);

      setSelected(chat);

    } catch (requestError) {
      console.error("Could not start conversation:", requestError);

      setError("Could not start conversation.");
    }
  }

  // Send message
  async function sendMessage(event: FormEvent) {

    event.preventDefault();

    if (!content.trim() || !selected) return;

    const messageText = content.trim();

    setContent("");

    try {
      const response = await api.post("/messages", {
        chatId: selected._id,
        content: messageText,
      });

      const message = response.data.message as Message;

      setMessages((old) =>
        old.some((item) => item._id === message._id)
          ? old
          : [...old, message]
      );

      connectSocket(token || "").emit("send_message", {
        chatId: selected._id,
        messageId: message._id,
      });

    } catch (requestError) {

      console.error("Message could not be sent:", requestError);

      setError("Message could not be sent.");

      setContent(messageText);
    }
  }

  return (
    <main className="chat-shell">

      <aside className="sidebar">

        {/* Header */}
        <header className="sidebar-header">

          <div className="brand-mark small">
            <MessageCircle size={19} />
          </div>

          <div>
            <strong>Connect</strong>
            <small>Messages</small>
          </div>

          <button
            className="icon-button logout"
            title="Logout"
            onClick={() => {
              disconnectSocket();
              logout();
            }}
          >
            <LogOut size={18} />
          </button>

        </header>

        {/* User Search */}
        <div className="search-box">

          <Search size={17} />

          <input
            value={query}
            onChange={(event) =>
              void searchUsers(event.target.value)
            }
            placeholder="Search registered users..."
          />

        </div>

        {/* Registered Users Heading */}
        <div className="registered-users-heading">

          <span>
            {query
              ? "SEARCH RESULTS"
              : "REGISTERED USERS"}
          </span>

          <span className="online-summary">
            <i />
            {onlineCount} online
          </span>

        </div>

        {/* Registered Users List */}
        <div className="people-results">

          {loadingUsers && (
            <p className="empty-hint">
              Loading registered users...
            </p>
          )}

          {!loadingUsers && people.map((person) => (

            <button
              key={person._id}
              onClick={() => void startChat(person)}
              className="person-row"
            >

              <span className="person-avatar-wrap">

                <span className="avatar">
                  {person.username?.[0]?.toUpperCase() || "U"}
                </span>

                <i
                  className={`presence-dot ${
                    person.isOnline
                      ? "online"
                      : "offline"
                  }`}
                />

              </span>

              <span className="person-meta">

                <strong>{person.username}</strong>

                <small>
                  {person.isOnline
                    ? "Online"
                    : person.lastSeen
                      ? `Last seen ${new Date(
                          person.lastSeen
                        ).toLocaleString()}`
                      : person.email}
                </small>

              </span>

            </button>

          ))}

          {!loadingUsers && people.length === 0 && (
            <p className="empty-hint">
              {query
                ? "No matching registered users."
                : "No other registered users yet."}
            </p>
          )}

        </div>

        {/* Recent Conversations */}
        <div className="list-heading">
          RECENT CONVERSATIONS
        </div>

        <div className="chat-list">

          {chats.map((chat) => {

            const other = chat.members.find(
              (member) => member._id !== user?._id
            );

            return (
              <button
                key={chat._id}
                className={`chat-row ${
                  selected?._id === chat._id
                    ? "selected"
                    : ""
                }`}
                onClick={() => setSelected(chat)}
              >

                <span className="avatar">
                  {(
                    chat.isGroupChat
                      ? chat.chatName?.[0]
                      : other?.username?.[0]
                  )?.toUpperCase() || "C"}
                </span>

                <span className="chat-row-copy">

                  <strong>
                    {chat.isGroupChat
                      ? chat.chatName
                      : other?.username || "Chat"}
                  </strong>

                  <small>
                    {chat.latestMessage?.content ||
                      "Start a conversation"}
                  </small>

                </span>

              </button>
            );
          })}

          {chats.length === 0 && (
            <p className="empty-hint">
              No conversations yet. Select a registered user to start chatting.
            </p>
          )}

        </div>

        {/* Current User */}
        <footer className="user-footer">

          <span className="avatar">
            {user?.username?.[0]?.toUpperCase() || "Y"}
          </span>

          <span>
            <strong>{user?.username || "Your account"}</strong>
            <small>{user?.email}</small>
          </span>

        </footer>

      </aside>

      {/* Conversation Area */}
      <section className="conversation">

        {selected ? (
          <>

            <header className="conversation-header">

              <span className="avatar">
                {title[0]?.toUpperCase()}
              </span>

              <div>
                <strong>{title}</strong>
                <small>Conversation</small>
              </div>

            </header>

            <div className="messages">

              {messages.map((message) => (

                <div
                  key={message._id}
                  className={`message ${
                    typeof message.sender === "object" &&
                    message.sender._id === user?._id
                      ? "mine"
                      : ""
                  }`}
                >

                  <p>{message.content}</p>

                  <time>
                    {new Date(
                      message.createdAt
                    ).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>

                </div>

              ))}

              {messages.length === 0 && (
                <div className="empty-conversation">

                  <MessageCircle size={34} />

                  <strong>No messages yet</strong>

                  <span>
                    Send the first message to get things going.
                  </span>

                </div>
              )}

            </div>

            <form
              className="message-form"
              onSubmit={sendMessage}
            >

              <input
                value={content}
                onChange={(event) =>
                  setContent(event.target.value)
                }
                placeholder="Write a message..."
              />

              <button
                className="send-button"
                disabled={!content.trim()}
              >
                <Send size={18} />
              </button>

            </form>

          </>
        ) : (

          <div className="welcome-panel">

            <div className="welcome-icon">
              <Users size={30} />
            </div>

            <h2>Your conversations, connected.</h2>

            <p>
              Choose a registered user or a conversation to start chatting.
            </p>

          </div>

        )}

        {error && (
          <button
            className="toast"
            onClick={() => setError("")}
          >
            {error} ×
          </button>
        )}

      </section>

    </main>
  );
}
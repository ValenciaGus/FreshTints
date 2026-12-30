import { chatGPTSignInPath, chatGPTSignOutPath } from "../chatgpt-auth";
import Dashboard from "./dashboard";

export default function Staff() {
  return <Dashboard signIn={chatGPTSignInPath("/staff")} signOut={chatGPTSignOutPath("/")} />;
}


import { useEffect, useState } from "react";
import { getImageUrl } from "../../lib/api";

// Shows the person's profile image; falls back to the first letter of their name.
export default function ChatAvatar({ user, className }) {
  const source = user?.profileImage || user?.avatar;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [source]);
  const letter = (String(user?.name || "").trim().charAt(0) || "V").toUpperCase();
  return (
    <div className={className}>
      {source && !failed
        ? <img src={getImageUrl(source)} alt="" onError={() => setFailed(true)} />
        : letter}
    </div>
  );
}

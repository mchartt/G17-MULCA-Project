import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faDiscord, faSlack } from "../lib/icons";
import type { LinkedChannel } from "../lib/types";

export type Place = LinkedChannel["channel"];
export const PLACE_NAMES: Record<Place, string> = { discord: "Discord", slack: "Slack" };
export const PLACE_ICONS = { discord: faDiscord, slack: faSlack };

/** "#general in Group 17"; a channel whose bot has not said its name yet is "A Discord channel". */
export function channelTitle({ channel, name, server }: LinkedChannel): string {
  if (!name) return `A ${PLACE_NAMES[channel]} channel`;
  return server ? `${name} in ${server}` : name;
}

const since = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Connect dialog: the channels already linked, first, so nobody links the same one twice to be sure. */
export function LinkedChannels({ place, channels }: { place: Place; channels: LinkedChannel[] }) {
  if (channels.length === 0) {
    // 22/12: Cadence was in the workspace, the channel was not linked, and nothing here said which was missing.
    return (
      <p className="linked-none">
        <strong>No {PLACE_NAMES[place]} channel is connected to this space yet.</strong>{" "}
        Step 1 only adds Cadence to your {place === "discord" ? "server" : "workspace"}. The channel connects when you paste the link in it (step 2).
      </p>
    );
  }
  return (
    <section className="linked-now" aria-label={`Connected on ${PLACE_NAMES[place]}`}>
      <p className="linked-now__title"><FontAwesomeIcon icon={faCircleCheck} aria-hidden="true" /> {PLACE_NAMES[place]} is already connected</p>
      <ul>
        {channels.map((c, n) => (
          <li key={n}><strong>{channelTitle(c)}</strong> <span className="muted small">since {since(c.linked_at)}</span></li>
        ))}
      </ul>
      <p className="muted small">Nothing else to do. To disconnect a channel, write <code>/coordinator unlink</code> in it.</p>
    </section>
  );
}

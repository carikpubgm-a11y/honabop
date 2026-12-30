import { buttonClass } from "@/components/ui";
import { followLink, telegramBot } from "@/lib/data/telegram";
import { t } from "@/lib/i18n";

const text = t.telegram.customer;

/** On the customer's order page. `message`: what the bot will write next. Nothing at all while the site has no bot. */
export function FollowOrder({ token, message }: { token: string; message: string }) {
  if (!telegramBot) return null;
  return (
    <section className="border-t-3 border-graphite pt-4">
      <h2 className="text-head">{text.title}</h2>
      <figure className="mt-3">
        <figcaption className="text-sm text-graphite-soft">{text.example}</figcaption>
        <blockquote className="mt-1 w-fit rounded-lg rounded-bl-none bg-paper-deep px-4 py-2.5">{message}</blockquote>
      </figure>
      <p className="mt-3 text-graphite-soft">{text.text}</p>
      <a href={followLink(token)} target="_blank" rel="noreferrer" className={buttonClass("secondary", "mt-4")}>
        {text.follow}
      </a>
    </section>
  );
}

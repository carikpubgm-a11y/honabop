import { KIND_SLUGS } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";
import { t } from "@/lib/i18n";

/** "TV zona" keeps its capitals inside a sentence, "Shkaf" does not. */
const inside = (name: string) => (/^\p{Lu}{2}/u.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));

/** What a customer can put together and order in the constructor today. */
export const orderKinds = readyKinds.map((kind) => ({ kind, name: t.engine.kinds[kind], href: `/konstruktor/${KIND_SLUGS[kind]}` }));
/** The same as words of a sentence. */
export const orderKindNames = orderKinds.map(({ name }) => inside(name)).join(", ");

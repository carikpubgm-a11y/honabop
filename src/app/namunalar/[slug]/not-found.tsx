import { Missing } from "@/features/katalog/Missing";
import { t } from "@/lib/i18n";

export default function NotFound() {
  return <Missing {...t.katalog.missing.sample} href="/namunalar" />;
}

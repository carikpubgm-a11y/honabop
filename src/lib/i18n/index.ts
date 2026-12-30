import { admin } from "./uz/admin";
import { ar } from "./uz/ar";
import { common } from "./uz/common";
import { configurator } from "./uz/configurator";
import { engine } from "./uz/engine";
import { explode } from "./uz/explode";
import { hero } from "./uz/hero";
import { hisobim } from "./uz/hisobim";
import { katalog } from "./uz/katalog";
import { konstruktor } from "./uz/konstruktor";
import { maker } from "./uz/maker";
import { pages } from "./uz/pages";
import { shop } from "./uz/shop";
import { telegram } from "./uz/telegram";
import { ustalar } from "./uz/ustalar";
import { xona } from "./uz/xona";

/** The one dictionary. Russian will be a second object of the same shape. */
export const uz = { common, hero, configurator, katalog, konstruktor, maker, engine, explode, ustalar, pages, shop, admin, xona, hisobim, telegram, ar } as const;
export const t = uz;

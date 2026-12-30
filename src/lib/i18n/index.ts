import { common } from "./uz/common";
import { configurator } from "./uz/configurator";
import { engine } from "./uz/engine";
import { explode } from "./uz/explode";
import { hero } from "./uz/hero";
import { konstruktor } from "./uz/konstruktor";
import { maker } from "./uz/maker";
import { pages } from "./uz/pages";
import { ustalar } from "./uz/ustalar";

/** The one dictionary. Russian will be a second object of the same shape. */
export const uz = { common, hero, configurator, konstruktor, maker, engine, explode, ustalar, pages } as const;
export const t = uz;

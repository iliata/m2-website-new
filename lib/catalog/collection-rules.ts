/** Правилата за колекциите от data/collections.json (DECISIONS.md № 139): един файл, който панелът може да сменя */
import raw from "@/data/collections.json";
import type { CollectionRules } from "./collections";

export const collectionRules = raw as CollectionRules;

import { SITE } from "./config";

export type Contributor = { login: string; picture: string };
export type Contributors = { people: Contributor[]; files: Map<string, Uint8Array> };
type Listed = { login: string; source: string };

const API = `${SITE.repo.replace("https://github.com/", "https://api.github.com/repos/")}/contributors`;
/** The list the live site was built with, for when GitHub has had too many questions from this address. */
const LAST_LIST = "https://whirlwindcss.com/contributors.json";
const PER_PAGE = 100;
/** GitHub names no more than 500 people. */
const MAX_PAGES = 5;
const TIMEOUT_MS = 8000;
/** Twice the size they are shown at. */
const PICTURE_SIZE = 112;
const EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" };
/** Names become file names and links, so nothing else gets through. */
const LOGIN = /^[a-z\d][a-z\d-]{0,38}$/i;

type Get = (url: string) => Promise<Response>;
const get: Get = (url) => fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });

async function read(url: string, ask: Get): Promise<Response> {
  const response = await ask(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
}

async function rows(url: string, ask: Get): Promise<Record<string, unknown>[]> {
  const list: unknown = await (await read(url, ask)).json();
  if (!Array.isArray(list)) throw new Error(`${url} did not send a list`);
  return list;
}

async function fromGitHub(ask: Get): Promise<Listed[]> {
  const found: Listed[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const list = await rows(`${API}?per_page=${PER_PAGE}&page=${page}`, ask);
    for (const { login, type, avatar_url } of list) {
      if (type !== "User" || !LOGIN.test(String(login)) || !String(avatar_url).startsWith("https://avatars.githubusercontent.com/"))
        continue;
      const picture = new URL(String(avatar_url));
      picture.searchParams.set("s", String(PICTURE_SIZE));
      found.push({ login: String(login), source: picture.href });
    }
    if (list.length < PER_PAGE) break;
  }
  return found;
}

async function fromLastBuild(ask: Get): Promise<Listed[]> {
  return (await rows(LAST_LIST, ask))
    .filter(({ login, picture }) => LOGIN.test(String(login)) && /^\/contributors\/[\w-]+\.\w+$/.test(String(picture)))
    .map(({ login, picture }) => ({ login: String(login), source: new URL(String(picture), LAST_LIST).href }));
}

/** Everyone with a commit, most commits first, and their pictures. Without a network the list is empty and the site still builds. */
export async function loadContributors(ask: Get = get, warn: (message: string) => void = console.warn): Promise<Contributors> {
  const listed = await fromGitHub(ask)
    .catch((error: Error) => {
      warn(`Contributors: ${error.message}. Using the list from the live site.`);
      return fromLastBuild(ask);
    })
    .catch((error: Error) => {
      warn(`Contributors: ${error.message}. Leaving them out.`);
      return [];
    });
  const loaded = await Promise.all(
    listed.map(async ({ login, source }) => {
      try {
        const response = await read(source, ask);
        const extension = EXTENSIONS[response.headers.get("content-type")?.split(";")[0] ?? ""];
        if (!extension) throw new Error(`${source} is not a picture`);
        return { login, picture: `/contributors/${login}.${extension}`, bytes: new Uint8Array(await response.arrayBuffer()) };
      } catch (error) {
        warn(`Contributors: ${(error as Error).message}. Leaving out ${login}.`);
        return null;
      }
    }),
  );
  const kept = loaded.filter((person) => person !== null);
  return {
    people: kept.map(({ login, picture }) => ({ login, picture })),
    files: new Map(kept.map(({ picture, bytes }) => [picture.slice(1), bytes])),
  };
}

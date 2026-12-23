import { expect, test } from "bun:test";
import { loadContributors } from "../src/contributors";
import { community } from "../src/home-community";

const AVATARS = "https://avatars.githubusercontent.com/u";
const picture = (type = "image/png") => new Response(new Uint8Array([1, 2]), { headers: { "content-type": type } });
const user = (login: string, more = {}) => ({ login, type: "User", avatar_url: `${AVATARS}/${login}?v=4`, ...more });

/** Answers from the first entry whose key the address starts with, and refuses the rest. */
function site(answers: Record<string, () => Response>) {
  const asked: string[] = [];
  const warnings: string[] = [];
  const ask = async (url: string) => {
    asked.push(url);
    const key = Object.keys(answers).find((start) => url.startsWith(start));
    return key ? answers[key]() : new Response("", { status: 403 });
  };
  return { asked, warnings, load: () => loadContributors(ask, (message) => warnings.push(message)) };
}

test("people are listed in order with their own copy of the picture, and bots and odd names are not", async () => {
  const list = [
    user("ada"),
    user("robot[bot]", { type: "Bot" }),
    user("../up"),
    user("eve", { avatar_url: "https://evil.example/x.png" }),
    user("bo-b"),
  ];
  const { asked, load, warnings } = site({ "https://api.github.com/": () => Response.json(list), [AVATARS]: () => picture("image/jpeg") });
  const { people, files } = await load();
  expect(people).toEqual([
    { login: "ada", picture: "/contributors/ada.jpg" },
    { login: "bo-b", picture: "/contributors/bo-b.jpg" },
  ]);
  expect([...files.keys()]).toEqual(["contributors/ada.jpg", "contributors/bo-b.jpg"]);
  expect(asked).toContain(`${AVATARS}/ada?v=4&s=112`);
  expect(warnings).toEqual([]);
});

test("a full page of names is followed by the next one", async () => {
  let page = 0;
  const { load } = site({
    "https://api.github.com/": () => Response.json(page++ ? [user("last")] : Array.from({ length: 100 }, (_, i) => user(`dev${i}`))),
    [AVATARS]: () => picture(),
  });
  expect((await load()).people).toHaveLength(101);
});

test("when GitHub refuses, the live site's list is used", async () => {
  const { load, warnings } = site({
    "https://whirlwindcss.com/contributors.json": () =>
      Response.json([
        { login: "ada", picture: "/contributors/ada.png" },
        { login: "eve", picture: "https://evil.example/x.png" },
      ]),
    "https://whirlwindcss.com/contributors/": () => picture(),
  });
  expect((await load()).people).toEqual([{ login: "ada", picture: "/contributors/ada.png" }]);
  expect(warnings).toHaveLength(1);
});

test("with no answers at all the site still builds, and says why nobody is listed", async () => {
  const { load, warnings } = site({});
  expect((await load()).people).toEqual([]);
  expect(warnings).toHaveLength(2);
});

test("something that is not a picture is left out", async () => {
  const { load, warnings } = site({
    "https://api.github.com/": () => Response.json([user("ada")]),
    [AVATARS]: () => picture("image/svg+xml"),
  });
  expect((await load()).people).toEqual([]);
  expect(warnings[0]).toContain("Leaving out ada");
});

test("there is always one place left for you", () => {
  const people = (count: number) => Array.from({ length: count }, (_, i) => ({ login: `dev${i}`, picture: `/contributors/dev${i}.png` }));
  const places = (count: number) => community(people(count)).match(/<li/g)?.length;
  expect([0, 1, 19, 20, 50].map(places)).toEqual([20, 20, 20, 21, 51]);
  for (const count of [0, 1, 50]) expect(community(people(count)).match(/Your place, read/g)).toHaveLength(1);
});

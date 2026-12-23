/** The classes the parity scoreboard checks. Grows as Whirlwind grows. */
export const CLASSES = `
flex hidden block inline-flex grid contents absolute relative fixed sticky static
top-0 inset-0 -inset-x-2 inset-x-0 left-1/2 right-4 bottom-auto -top-px z-10 z-50 -z-10 z-auto order-first order-2
overflow-hidden overflow-x-auto overflow-y-scroll overscroll-contain
flex-1 flex-auto flex-none flex-col flex-row flex-wrap grow grow-0 shrink-0 basis-1/2 basis-full basis-64
gap-4 gap-x-2 gap-y-1.5 gap-px space-y-4 space-x-2 -space-x-1 space-y-reverse
justify-between justify-center items-center items-start self-end self-stretch content-center place-items-center place-content-center
col-span-2 col-span-full col-start-2 row-start-1 grid-cols-3 grid-cols-12 grid-rows-2 grid-cols-none grid-flow-col auto-rows-fr
p-4 p-px p-0 px-6 py-2.5 pt-8 pl-0.5 m-auto mx-auto -mt-2 mb-4 my-px ms-2 me-auto
w-full w-screen w-1/2 w-64 w-auto w-fit w-px h-dvh h-screen h-12 size-10 size-full min-w-0 min-h-screen max-w-md max-w-7xl max-w-none max-h-96 max-w-prose
text-sm text-lg text-4xl text-center text-white text-white/80 text-red-500/50 text-gray-900 text-current text-transparent text-inherit text-sm/6 text-lg/tight
font-mono font-sans font-bold font-medium font-semibold leading-tight leading-6 leading-none tracking-wide tracking-tight -tracking-wide
italic underline line-through no-underline uppercase capitalize truncate text-ellipsis whitespace-nowrap whitespace-pre-wrap break-words break-all text-balance text-pretty antialiased tabular-nums line-clamp-2 line-clamp-none
bg-white bg-black/50 bg-red-500 bg-blue-500/10 bg-transparent bg-current bg-cover bg-center bg-no-repeat bg-fixed bg-none
bg-linear-to-r bg-gradient-to-b from-red-500 via-green-500 to-blue-500 from-transparent
rounded rounded-full rounded-none rounded-md rounded-xl rounded-t-lg rounded-l-none rounded-tr-2xl
border border-2 border-0 border-t border-b-2 border-x border-gray-200 border-red-500/20 border-transparent border-dashed border-none
outline-none outline-hidden outline outline-2 outline-offset-2 outline-blue-500 outline-dashed
opacity-50 opacity-0 opacity-100 shadow shadow-sm shadow-lg shadow-none shadow-xl shadow-red-500 shadow-black/20
ring ring-0 ring-2 ring-blue-500 ring-black/5 ring-inset ring-offset-2 ring-offset-white
blur blur-sm blur-none brightness-50 contrast-125 grayscale invert sepia saturate-150 -hue-rotate-15 backdrop-blur backdrop-blur-md backdrop-brightness-90 filter-none
transition transition-all transition-colors transition-opacity transition-transform transition-none duration-200 duration-150 ease-out ease-in-out ease-linear delay-150
translate-x-4 -translate-y-1/2 translate-x-full -translate-x-px translate-y-0 scale-95 scale-100 -scale-x-100 rotate-45 -rotate-90 origin-top-left
animate-spin animate-ping animate-pulse animate-bounce animate-none
cursor-pointer cursor-not-allowed select-none select-text pointer-events-none pointer-events-auto resize-none touch-none appearance-none
fill-current fill-none stroke-current stroke-2 accent-blue-500 caret-red-500 decoration-blue-500
aspect-video aspect-square aspect-auto aspect-4/3 object-cover object-contain object-center
sr-only not-sr-only visible invisible isolate box-border
w-[calc(100%-2rem)] h-[50vh] p-[3px] bg-[#ff0000] bg-[url(/img.png)] text-[14px] text-[color:var(--brand)] bg-(--brand) w-(--width) grid-cols-[1fr_auto] top-[var(--offset)]
[mask-type:alpha] [--my-var:10px] !p-4 p-4! -m-[2px]
hover:bg-blue-600 focus:outline-none focus-visible:ring-2 active:scale-95 disabled:opacity-50 group-hover:opacity-50 peer-checked:block
md:flex lg:grid-cols-3 2xl:p-2 max-md:hidden min-[600px]:flex max-[400px]:hidden sm:max-lg:block
min-[calc(10rem-2px)]:flex max-[calc(10rem-2px)]:flex min-[clamp(1rem,2vw,3rem)]:flex max-[min(40rem,50vw)]:flex min-[.5rem]:flex min-[calc(theme(--breakpoint-md)-1px)]:flex min-[--spacing(100)]:flex not-min-[calc(10rem-2px)]:flex
dark:bg-gray-900 dark:md:hover:text-white motion-reduce:transition-none motion-safe:animate-spin print:hidden
first:mt-0 last:mb-0 odd:bg-white even:bg-gray-50 placeholder:text-gray-400 before:block after:absolute file:border-0 selection:bg-blue-200
data-[state=open]:block data-active:flex aria-checked:flex aria-expanded:rotate-180 [&_p]:mt-2 [&>svg]:size-4 *:p-2 supports-[display:grid]:grid
nth-3:flex nth-[2n+1]:flex nth-last-3:flex nth-last-[n+3]:flex nth-of-type-2:flex nth-of-type-[2n]:flex nth-last-of-type-2:flex nth-last-of-type-[2n+1]:flex group-nth-last-3:flex not-nth-of-type-2:flex
has-[:checked]:bg-blue-50 not-first:mt-2 open:block starting:opacity-0 rtl:mr-2 @md:flex hover:space-y-2
`
  .trim()
  .split(/\s+/);

import { motion, steps } from "motion/react";
import { useShallow } from "zustand/react/shallow";
import backImg from "../assets/images/back.png";
import homeImg from "../assets/images/home.png";
import menuImg from "../assets/images/menu.png";
import { useMobileStore, useSystemStore } from "../store";
import { cn } from "../utils";
import MobilePanel from "./MobilePanel";
import SmartImage from "./SmartImage";

const MobileTaskbar = () => {
	const [toggleMenu, home, back, windowOpen, menuOpen] = useMobileStore(
		useShallow(state => [
			state.toggleMenu,
			state.home,
			state.back,
			state.windowOpen,
			state.menuOpen,
		]),
	);
	const windows = useSystemStore(state => state.windows.length);
	const showTaskbarBackdrop =
		windowOpen?.sysObj.name === "about_me" ||
		windowOpen?.sysObj.name === "resume";
	return (
		<>
			<MobilePanel />
			{showTaskbarBackdrop && (
				<div
					aria-hidden
					className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-36 bg-linear-to-t from-black-primary via-black-primary/80 to-transparent"
				/>
			)}
			<motion.nav
				aria-label="Mobile navigation"
				className="fixed bottom-0 w-full p-0 font-bold short:px-4 short:py-2"
				variants={{
					unloaded: { opacity: 0, y: "100%" },
					loaded: {
						opacity: 1,
						y: 0,
						transition: {
							type: "tween",
							ease: steps(5),
							delay: 0.5,
						},
					},
				}}
			>
				<div
					className={cn(
						"relative flex from-black-primary/75 from-25% to-dark-primary/75 to-70% text-white outline-2 outline-white-primary",
						(!windowOpen || menuOpen) && "bg-linear-to-r",
					)}
				>
					<button
						className="flex grow justify-center short:py-2"
						type="button"
						aria-label={
							menuOpen ? "Close app menu" : "Open app menu"
						}
						aria-expanded={menuOpen}
						onClick={() =>
							windows == 0 && menuOpen ? home() : toggleMenu()
						}
					>
						<SmartImage
							src={menuImg}
							alt=""
							draggable="false"
							className="size-12"
						/>
					</button>
					<button
						className="flex grow justify-center short:py-2"
						type="button"
						aria-label="Home"
						onClick={home}
					>
						<SmartImage
							src={homeImg}
							alt=""
							draggable="false"
							className="size-12"
						/>
					</button>
					<button
						className="flex grow justify-center short:py-2"
						type="button"
						aria-label="Back"
						onClick={back}
					>
						<SmartImage
							src={backImg}
							alt=""
							draggable="false"
							className="size-12"
						/>
					</button>
				</div>
			</motion.nav>
		</>
	);
};

export default MobileTaskbar;

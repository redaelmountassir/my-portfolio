import { resumeWindow } from "./data";
import SectionTitle from "./SectionTitle";
import WindowSlot from "./WindowSlot";

const Resume = () => {
	if (!resumeWindow) return null;

	return (
		<section
			id="resume"
			className="mx-auto flex w-full relative max-w-6xl flex-col gap-8 px-4 py-16 md:px-8"
		>
			<SectionTitle>• Resume</SectionTitle>
			<a
				href="https://drive.google.com/file/d/1STJW0OAkLnxDQ1MSSFybhIz-aT0fpYWQ/view?usp=sharing"
				target="_blank"
				rel="noreferrer"
				className="font-bold right-8 absolute bg-black-primary/80 p-2 border-2 text-yellow-accent underline underline-offset-4 focus-visible:text-white-primary"
			>
				{">"} DOWNLOAD
			</a>
			<WindowSlot windowData={resumeWindow} />
		</section>
	);
};

export default Resume;

import { useContext, useEffect } from "react";
import { MobileContext } from "../../../store/MobileContext";
import { cn } from "../../../utils";
import { InternalWindowDataContext } from "../../window/windowContext";
import PDFNoSupport from "./PDFNoSupport";

const PDFReader = () => {
	const { setTitle, sysObj, hasTaskbar } =
		useContext(InternalWindowDataContext) ?? {};
	const isMobile = useContext(MobileContext);
	useEffect(
		() => setTitle && sysObj && setTitle(`${sysObj.name}.pdf - PDF Reader`),
		[sysObj],
	);

	return (
		<iframe
			title="Resume of Reda Elmountassir"
			src="https://drive.google.com/file/d/1STJW0OAkLnxDQ1MSSFybhIz-aT0fpYWQ/preview"
			width="100%"
			height="100%"
			className={cn(
				"border-none",
				isMobile && hasTaskbar
					? "flex-none h-[calc(100%-3rem)] short:h-[calc(100%-5rem)]"
					: "h-full flex-1",
			)}
		>
			<PDFNoSupport />
		</iframe>
	);
};

export default PDFReader;

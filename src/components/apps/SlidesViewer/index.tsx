import { useContext, useEffect } from "react";
import { MobileContext } from "../../../store/MobileContext";
import { isFile } from "../../../store/types";
import { cn } from "../../../utils";
import { InternalWindowDataContext } from "../../window/windowContext";

const SlidesViewer = () => {
	const { setTitle, sysObj, hasTaskbar } =
		useContext(InternalWindowDataContext) ?? {};
	const isMobile = useContext(MobileContext);

	useEffect(() => {
		if (setTitle && sysObj)
			setTitle(`${sysObj.name}.pptx - Slides Viewer`);
	}, [setTitle, sysObj]);

	const slidesUrl =
		sysObj && isFile(sysObj) && typeof sysObj.value === "string"
			? sysObj.value
			: undefined;

	if (!slidesUrl)
		return (
			<div className="flex flex-1 items-center justify-center p-6 text-center text-white-primary">
				A presentation link will be added soon.
			</div>
		);

	return (
		<iframe
			title={`Slides: ${sysObj?.name ?? "presentation"}`}
			src={slidesUrl}
			width="100%"
			height="100%"
			className={cn(
				"border-none",
				isMobile && hasTaskbar
					? "flex-none h-[calc(100%-3rem)] short:h-[calc(100%-5rem)]"
					: "h-full flex-1",
			)}
		/>
	);
};

export default SlidesViewer;

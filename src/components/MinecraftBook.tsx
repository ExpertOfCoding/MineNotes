"use client";

import {
  useState,
  useRef,
  useEffect,
  useImperativeHandle,
  forwardRef,
  ChangeEvent,
} from "react";

// ─── Size config ──────────────────────────────────────────────────────────────
const SIZES = {
  small: 0.65,
  medium: 1.0,
  large: 1.4,
} as const;

export type BookSize = keyof typeof SIZES;

// Base measurements at scale = 1 (medium)
const BASE = {
  bookW: 438,
  bookH: 537,

  textTop: 45,
  textLeft: 55,
  textW: 335,
  textH: 450,

  indicatorTop: 25,
  indicatorRight: 40,
  indicatorFontSize: 14,

  arrowLeft: 40,
  arrowRight: 40,
  arrowBottom: 40,
  arrowW: 54,
  arrowH: 30,

  fontSize: 24,
  lineHeight: 31.5,
  topPad: 4,

  signPx: 14,
  signPy: 6,
  signFontSize: 14,
} as const;

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BookHandle {
  /** Array of page text strings (length = PAGE_LIMIT) */
  pages: string[];
  /** Index of the currently visible page (0-based) */
  currentPage: number;
  /** Whether the book has been signed */
  isSigned: boolean;
  /** Total page limit */
  pageLimit: number;
}

export interface MinecraftBookProps {
  size?: BookSize;
  pageLimit?: number;
  autoFocus?: boolean;
  showSignButton?: boolean;
  /** Called whenever pages or currentPage change */
  onChange?: (handle: BookHandle) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

const MinecraftBook = forwardRef<BookHandle, MinecraftBookProps>(
  function MinecraftBook(
    {
      size = "medium",
      pageLimit = 50,
      autoFocus = true,
      showSignButton = true,
      onChange,
    },
    ref,
  ) {
    const scale = SIZES[size];

    // Derived measurements
    const s = (v: number) => Math.round(v * scale);
    const sf = (v: number) => parseFloat((v * scale).toFixed(2));

    const fontSize = sf(BASE.fontSize);
    const lineHeight = sf(BASE.lineHeight);
    const topPad = sf(BASE.topPad);

    // Max scroll height for 14 lines: 14 * lineHeight + topPad
    const MAX_HEIGHT = Math.round(14 * lineHeight + topPad);

    // ─── State ──────────────────────────────────────────────────────────────
    const [pages, setPages] = useState<string[]>(Array(pageLimit).fill(""));
    const [currentPage, setCurrentPage] = useState(0); // Index of the LEFT page in spread
    const [isSigned, setIsSigned] = useState(false);
    const [viewStatus, setViewStatus] = useState<"front" | "spread" | "back">(
      "front",
    );

    const [animState, setAnimState] = useState<
      "none" | "openingFront" | "closingFront" | "openingBack" | "closingBack"
    >("none");

    const textareaRefLeft = useRef<HTMLTextAreaElement>(null);
    const textareaRefRight = useRef<HTMLTextAreaElement>(null);
    const measureRef = useRef<HTMLTextAreaElement>(null);

    // ─── Expose handle ───────────────────────────────────────────────────────
    useImperativeHandle(
      ref,
      () => ({ pages, currentPage, isSigned, pageLimit }),
      [pages, currentPage, isSigned, pageLimit],
    );

    // Notify parent on change
    useEffect(() => {
      onChange?.({ pages, currentPage, isSigned, pageLimit });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pages, currentPage, isSigned]);

    // ─── Measurement helpers ─────────────────────────────────────────────────
    const measureHeight = (text: string): number => {
      const m = measureRef.current;
      if (!m) return 0;
      m.value = text.endsWith("\n") ? text + " " : text;
      return m.scrollHeight;
    };

    const sliceToFit = (text: string): { fits: string; overflow: string } => {
      if (measureHeight(text) <= MAX_HEIGHT)
        return { fits: text, overflow: "" };
      let fits = text;
      let overflow = "";
      while (fits.length > 0 && measureHeight(fits) > MAX_HEIGHT) {
        const match = fits.match(/(\s*\S+|\s+)$/);
        const chunk =
          match && match[0].length < fits.length ? match[0] : fits.slice(-1);
        overflow = chunk + overflow;
        fits = fits.slice(0, -chunk.length);
      }
      return { fits, overflow };
    };

    // ─── Input handler ───────────────────────────────────────────────────────
    const handleInput = (
      e: ChangeEvent<HTMLTextAreaElement>,
      isRight: boolean,
    ) => {
      if (isSigned) return;
      if (!measureRef.current) return;

      const pIdx = isRight ? currentPage + 1 : currentPage;
      const target = e.target;
      const newText = target.value;
      const cursorPos = target.selectionStart;

      if (measureHeight(newText) <= MAX_HEIGHT) {
        const newPages = [...pages];
        newPages[pIdx] = newText;
        setPages(newPages);
        return;
      }

      const { fits, overflow } = sliceToFit(newText);
      const newPages = [...pages];
      newPages[pIdx] = fits;

      if (overflow.length > 0 && pIdx + 1 < pageLimit) {
        const trimmed = overflow.replace(/^\n/, "");
        newPages[pIdx + 1] = trimmed + newPages[pIdx + 1];
      }

      const cursorSpilled = cursorPos > fits.length;
      setPages(newPages);

      if (cursorSpilled && pIdx + 1 < pageLimit) {
        const nextPIdx = pIdx + 1;
        // If we were on left, move to right
        // If we were on right, move to next spread
        if (!isRight) {
          // Move from left to right on same spread
          setTimeout(() => {
            const ta = textareaRefRight.current;
            if (ta) {
              ta.focus();
              const posInNext = Math.max(
                0,
                cursorPos - fits.length - (overflow.startsWith("\n") ? 1 : 0),
              );
              const safe = Math.min(posInNext, ta.value.length);
              ta.setSelectionRange(safe, safe);
            }
          }, 0);
        } else {
          // Move to next spread
          setCurrentPage(currentPage + 2);
          setTimeout(() => {
            const ta = textareaRefLeft.current;
            if (ta) {
              ta.focus();
              const posInNext = Math.max(
                0,
                cursorPos - fits.length - (overflow.startsWith("\n") ? 1 : 0),
              );
              const safe = Math.min(posInNext, ta.value.length);
              ta.setSelectionRange(safe, safe);
            }
          }, 0);
        }
      } else {
        target.value = fits;
        const safe = Math.min(cursorPos, fits.length);
        target.setSelectionRange(safe, safe);
      }
    };

    // ─── Key handler ─────────────────────────────────────────────────────────
    const handleKeyDown = (
      e: React.KeyboardEvent<HTMLTextAreaElement>,
      isRight: boolean,
    ) => {
      const pIdx = isRight ? currentPage + 1 : currentPage;
      if (
        e.key === "Backspace" &&
        pIdx > 0 &&
        e.currentTarget.selectionStart === 0 &&
        e.currentTarget.selectionEnd === 0
      ) {
        e.preventDefault();
        const prevPIdx = pIdx - 1;
        const prevText = pages[prevPIdx];
        const currText = pages[pIdx];
        const merged = prevText + currText;
        const { fits, overflow } = sliceToFit(merged);
        const newPages = [...pages];
        newPages[prevPIdx] = fits;
        newPages[pIdx] = overflow.length > 0 ? overflow.replace(/^\n/, "") : "";
        setPages(newPages);

        const caretPos = prevText.length;
        if (isRight) {
          // Back to left page of same spread
          setTimeout(() => {
            const ta = textareaRefLeft.current;
            if (ta) {
              ta.focus();
              const safe = Math.min(caretPos, ta.value.length);
              ta.setSelectionRange(safe, safe);
            }
          }, 0);
        } else {
          // Back to right page of previous spread
          setCurrentPage(currentPage - 2);
          setTimeout(() => {
            const ta = textareaRefRight.current;
            if (ta) {
              ta.focus();
              const safe = Math.min(caretPos, ta.value.length);
              ta.setSelectionRange(safe, safe);
            }
          }, 0);
        }
      }
    };

    // ─── Navigation & sign ───────────────────────────────────────────────────
    const changePage = (dir: number) => {
      if (viewStatus === "front") {
        if (dir > 0) handleOpen();
        return;
      }
      if (viewStatus === "back") {
        if (dir < 0) {
          handleOpenBack();
          setCurrentPage(
            Math.max(0, pageLimit % 2 === 0 ? pageLimit - 2 : pageLimit - 1),
          );
        }
        return;
      }

      const nextIdx = currentPage + dir * 2;
      if (nextIdx < 0) {
        handleClose();
        setCurrentPage(0);
      } else if (nextIdx >= pageLimit) {
        if (isSigned) handleCloseBack();
      } else {
        setCurrentPage(nextIdx);
      }
    };

    const handleOpen = () => {
      setAnimState("openingFront");
      setTimeout(() => {
        setViewStatus("spread");
        setAnimState("none");
      }, 800);
    };

    const handleClose = () => {
      setAnimState("closingFront");
      setTimeout(() => {
        setViewStatus("front");
        setAnimState("none");
      }, 800);
    };

    const handleOpenBack = () => {
      setAnimState("openingBack");
      setTimeout(() => {
        setViewStatus("spread");
        setAnimState("none");
      }, 800);
    };

    const handleCloseBack = () => {
      setAnimState("closingBack");
      setTimeout(() => {
        setViewStatus("back");
        setAnimState("none");
      }, 800);
    };

    const focusTextarea = (e: React.MouseEvent, isRight: boolean) => {
      if (!isSigned) {
        const ta = isRight ? textareaRefRight.current : textareaRefLeft.current;
        if (e.target !== ta) ta?.focus();
      }
    };

    // ─── Render helpers ──────────────────────────────────────────────────────

    const renderCover = (isBack: boolean = false) => {
      const isClosed = viewStatus === "front" || viewStatus === "back";
      return (
        <div
          className="relative"
          style={{
            width: s(BASE.bookW),
            height: s(BASE.bookH),
            backgroundImage: `url('/assets/book_${isBack ? "back" : "cover"}.png')`,
            backgroundSize: "100% 100%",
            imageRendering: "pixelated",
            cursor: "pointer",
            boxShadow: `0 ${s(10)}px ${s(20)}px rgba(0,0,0,0.5)`,
            transform: isBack ? "scaleX(-1)" : "none",
          }}
          onClick={() => (isBack ? setViewStatus("spread") : handleOpen())}
        />
      );
    };

    // ─── Render ──────────────────────────────────────────────────────────────

    // Animation styles
    const perspectiveStyle: any = {
      perspective: "2500px",
    };

    if (
      viewStatus === "front" ||
      animState === "openingFront" ||
      animState === "closingFront"
    ) {
      const isOpeningNow = animState === "openingFront";
      const isClosingNow = animState === "closingFront";
      const isAnimatingNow = isOpeningNow || isClosingNow;

      return (
        <div className="flex flex-col items-center" style={{ gap: s(20) }}>
          <div
            className="relative flex items-center justify-center"
            style={{
              width: isAnimatingNow ? s(BASE.bookW * 2) : s(BASE.bookW),
              height: s(BASE.bookH),
              ...perspectiveStyle,
              transition: "width 0.8s cubic-bezier(0.645, 0.045, 0.355, 1)",
            }}
          >
            {/* The Cover that flattens */}
            <div
              className="absolute"
              style={{
                width: s(BASE.bookW),
                height: s(BASE.bookH),
                left: isAnimatingNow ? "50%" : 0,
                transformStyle: "preserve-3d",
                transition:
                  "transform 0.8s cubic-bezier(0.645, 0.045, 0.355, 1), left 0.8s cubic-bezier(0.645, 0.045, 0.355, 1)",
                transform:
                  isOpeningNow || (viewStatus === "spread" && !isClosingNow)
                    ? "rotateY(-180deg)"
                    : "rotateY(0deg)",
                transformOrigin: "left",
                zIndex: 10,
                cursor: isAnimatingNow ? "default" : "pointer",
              }}
              onClick={isAnimatingNow ? undefined : handleOpen}
            >
              {/* Front side */}
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: `url('/assets/book_cover.png')`,
                  backgroundSize: "100% 100%",
                  imageRendering: "pixelated",
                  backfaceVisibility: "hidden",
                }}
              />
              {/* Inside left */}
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: `url('/assets/book.png')`,
                  backgroundSize: "100% 100%",
                  imageRendering: "pixelated",
                  transform: "rotateY(180deg) scaleX(-1)",
                  backfaceVisibility: "hidden",
                }}
              />
            </div>

            {/* The Right Page that reveals */}
            {isAnimatingNow && (
              <div
                className="absolute"
                style={{
                  width: s(BASE.bookW),
                  height: s(BASE.bookH),
                  left: "50%",
                  backgroundImage: `url('/assets/book.png')`,
                  backgroundSize: "100% 100%",
                  imageRendering: "pixelated",
                  zIndex: 5,
                }}
              />
            )}
          </div>

          {showSignButton && !isSigned && !isAnimatingNow && (
            <button
              className="bg-[#c6c6c6] border-[3px] border-black shadow-[inset_-3px_-3px_0px_#555,inset_3px_3px_0px_#fff] cursor-pointer font-['Minecraftia',sans-serif] active:shadow-[inset_3px_3px_0px_#555] active:translate-y-px"
              style={{
                paddingLeft: s(BASE.signPx),
                paddingRight: s(BASE.signPx),
                paddingTop: s(BASE.signPy),
                paddingBottom: s(BASE.signPy),
                fontSize: s(BASE.signFontSize),
              }}
              onClick={() => setIsSigned(true)}
            >
              İmzala (Bitir)
            </button>
          )}
          {isSigned && !isAnimatingNow && (
            <button
              className="bg-[#c6c6c6] border-[3px] border-black shadow-[inset_-3px_-3px_0px_#555,inset_3px_3px_0px_#fff] cursor-pointer font-['Minecraftia',sans-serif] active:shadow-[inset_3px_3px_0px_#555] active:translate-y-px"
              style={{
                paddingLeft: s(BASE.signPx),
                paddingRight: s(BASE.signPx),
                paddingTop: s(BASE.signPy),
                paddingBottom: s(BASE.signPy),
                fontSize: s(BASE.signFontSize),
              }}
              onClick={() => setIsSigned(false)}
            >
              İmzayı Kaldır
            </button>
          )}
        </div>
      );
    }

    if (
      viewStatus === "back" ||
      animState === "openingBack" ||
      animState === "closingBack"
    ) {
      const isOpeningNow = animState === "openingBack";
      const isClosingNow = animState === "closingBack";
      const isAnimatingNow = isOpeningNow || isClosingNow;

      return (
        <div className="flex flex-col items-center" style={{ gap: s(20) }}>
          <div
            className="relative flex items-center justify-center"
            style={{
              width: isAnimatingNow ? s(BASE.bookW * 2) : s(BASE.bookW),
              height: s(BASE.bookH),
              ...perspectiveStyle,
              transition: "width 0.8s cubic-bezier(0.645, 0.045, 0.355, 1)",
            }}
          >
            {/* The Back Cover that flattens */}
            <div
              className="absolute"
              style={{
                width: s(BASE.bookW),
                height: s(BASE.bookH),
                right: isAnimatingNow ? "50%" : 0,
                transformStyle: "preserve-3d",
                transition:
                  "transform 0.8s cubic-bezier(0.645, 0.045, 0.355, 1), right 0.8s cubic-bezier(0.645, 0.045, 0.355, 1)",
                transform:
                  isOpeningNow || (viewStatus === "spread" && !isClosingNow)
                    ? "rotateY(180deg)"
                    : "rotateY(0deg)",
                transformOrigin: "right",
                zIndex: 10,
                cursor: isAnimatingNow ? "default" : "pointer",
              }}
              onClick={isAnimatingNow ? undefined : handleOpenBack}
            >
              {/* Back side of cover (outside) */}
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: `url('/assets/book_back.png')`,
                  backgroundSize: "100% 100%",
                  imageRendering: "pixelated",
                  backfaceVisibility: "hidden",
                  transform: "scaleX(-1)", // User requested mirroring
                }}
              />
              {/* Inside right page */}
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: `url('/assets/book.png')`,
                  backgroundSize: "100% 100%",
                  imageRendering: "pixelated",
                  transform: "rotateY(-180deg)",
                  backfaceVisibility: "hidden",
                }}
              />
            </div>

            {/* The Left Page that reveals */}
            {isAnimatingNow && (
              <div
                className="absolute"
                style={{
                  width: s(BASE.bookW),
                  height: s(BASE.bookH),
                  right: "50%",
                  backgroundImage: `url('/assets/book.png')`,
                  backgroundSize: "100% 100%",
                  imageRendering: "pixelated",
                  transform: "scaleX(-1)",
                  zIndex: 5,
                }}
              />
            )}
          </div>

          {isSigned && !isAnimatingNow && (
            <button
              className="bg-[#c6c6c6] border-[3px] border-black shadow-[inset_-3px_-3px_0px_#555,inset_3px_3px_0px_#fff] cursor-pointer font-['Minecraftia',sans-serif] active:shadow-[inset_3px_3px_0px_#555] active:translate-y-px"
              style={{
                paddingLeft: s(BASE.signPx),
                paddingRight: s(BASE.signPx),
                paddingTop: s(BASE.signPy),
                paddingBottom: s(BASE.signPy),
                fontSize: s(BASE.signFontSize),
              }}
              onClick={() => setIsSigned(false)}
            >
              İmzayı Kaldır
            </button>
          )}
        </div>
      );
    }

    // Spread View
    return (
      <div className="flex flex-col items-center" style={{ gap: s(20) }}>
        <div className="flex relative items-center">
          {/* Left Page */}
          <div
            className="relative"
            style={{
              width: s(BASE.bookW),
              height: s(BASE.bookH),
              backgroundImage: `url('/assets/book.png')`,
              backgroundSize: "100% 100%",
              imageRendering: "pixelated",
              transform: "scaleX(-1)", // Mirror for left side
            }}
          />
          <div
            className="absolute left-0"
            style={{ width: s(BASE.bookW), height: s(BASE.bookH) }}
            onClick={(e) => focusTextarea(e, false)}
          >
            <div
              className="absolute text-[#555]"
              style={{
                top: s(BASE.indicatorTop),
                left: s(BASE.indicatorRight),
                fontSize: s(BASE.indicatorFontSize),
              }}
            >
              Sayfa {currentPage + 1}
            </div>
            <div
              className="absolute cursor-text"
              style={{
                top: s(BASE.textTop),
                left: s(BASE.textLeft),
                width: s(BASE.textW),
                height: s(BASE.textH),
              }}
            >
              <textarea
                ref={textareaRefLeft}
                value={pages[currentPage]}
                onChange={(e) => handleInput(e, false)}
                onKeyDown={(e) => handleKeyDown(e, false)}
                readOnly={isSigned}
                autoFocus={autoFocus}
                autoComplete="off"
                spellCheck={false}
                style={{
                  width: "100%",
                  height: "100%",
                  background: "transparent",
                  color: "#3f3f3f",
                  fontFamily: "'Minecraftia', monospace",
                  fontSize,
                  lineHeight: `${lineHeight}px`,
                  border: "none",
                  outline: "none",
                  resize: "none",
                  overflow: "hidden",
                  whiteSpace: "pre-wrap",
                  wordWrap: "break-word",
                  padding: `${topPad}px 0 0 0`,
                }}
              />
            </div>
            <button
              className="btn-arrow-back absolute cursor-pointer"
              style={{
                left: s(BASE.arrowLeft),
                bottom: s(BASE.arrowBottom),
                width: s(BASE.arrowW),
                height: s(BASE.arrowH),
              }}
              onClick={(e) => {
                e.stopPropagation();
                changePage(-1);
              }}
            />
          </div>

          {/* Right Page */}
          <div
            className="relative"
            style={{
              width: s(BASE.bookW),
              height: s(BASE.bookH),
              backgroundImage: `url('/assets/book.png')`,
              backgroundSize: "100% 100%",
              imageRendering: "pixelated",
            }}
          />
          <div
            className="absolute right-0"
            style={{ width: s(BASE.bookW), height: s(BASE.bookH) }}
            onClick={(e) => focusTextarea(e, true)}
          >
            <div
              className="absolute text-[#555]"
              style={{
                top: s(BASE.indicatorTop),
                right: s(BASE.indicatorRight),
                fontSize: s(BASE.indicatorFontSize),
              }}
            >
              Sayfa {currentPage + 2}
            </div>
            <div
              className="absolute cursor-text"
              style={{
                top: s(BASE.textTop),
                left: s(BASE.textLeft),
                width: s(BASE.textW),
                height: s(BASE.textH),
              }}
            >
              <textarea
                ref={textareaRefRight}
                value={pages[currentPage + 1] || ""}
                onChange={(e) => handleInput(e, true)}
                onKeyDown={(e) => handleKeyDown(e, true)}
                readOnly={isSigned}
                autoComplete="off"
                spellCheck={false}
                style={{
                  width: "100%",
                  height: "100%",
                  background: "transparent",
                  color: "#3f3f3f",
                  fontFamily: "'Minecraftia', monospace",
                  fontSize,
                  lineHeight: `${lineHeight}px`,
                  border: "none",
                  outline: "none",
                  resize: "none",
                  overflow: "hidden",
                  whiteSpace: "pre-wrap",
                  wordWrap: "break-word",
                  padding: `${topPad}px 0 0 0`,
                }}
              />
            </div>
            <button
              className="btn-arrow-forward absolute cursor-pointer"
              style={{
                right: s(BASE.arrowRight),
                bottom: s(BASE.arrowBottom),
                width: s(BASE.arrowW),
                height: s(BASE.arrowH),
              }}
              onClick={(e) => {
                e.stopPropagation();
                changePage(1);
              }}
            />
          </div>
        </div>

        {/* Action Buttons at the end of the book */}
        {currentPage + 2 >= pageLimit && !isSigned && showSignButton && (
          <button
            className="bg-[#c6c6c6] border-[3px] border-black shadow-[inset_-3px_-3px_0px_#555,inset_3px_3px_0px_#fff] cursor-pointer font-['Minecraftia',sans-serif] active:shadow-[inset_3px_3px_0px_#555] active:translate-y-px"
            style={{
              paddingLeft: s(BASE.signPx),
              paddingRight: s(BASE.signPx),
              paddingTop: s(BASE.signPy),
              paddingBottom: s(BASE.signPy),
              fontSize: s(BASE.signFontSize),
              marginTop: s(10),
            }}
            onClick={() => setIsSigned(true)}
          >
            İmzala (Bitir)
          </button>
        )}

        {/* Hidden measurement mirror */}
        <textarea
          ref={measureRef}
          aria-hidden="true"
          tabIndex={-1}
          readOnly
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: s(BASE.textW),
            height: 1,
            overflow: "hidden",
            visibility: "hidden",
            fontFamily: "'Minecraftia', monospace",
            fontSize,
            lineHeight: `${lineHeight}px`,
            whiteSpace: "pre-wrap",
            wordWrap: "break-word",
            padding: `${topPad}px 0 0 0`,
            border: "none",
          }}
        />
      </div>
    );
  },
);

export default MinecraftBook;

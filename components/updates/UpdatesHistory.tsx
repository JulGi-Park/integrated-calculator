"use client";

import {
  Children, cloneElement, isValidElement, useEffect, useRef, useState,
  useSyncExternalStore, type ReactNode,
} from "react";
import styles from "./UpdatesHistory.module.css";

const BATCH_SIZE = 10;
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function UpdatesHistory({ children }: Readonly<{ children: ReactNode }>) {
  const items = Children.toArray(children);
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [visible, setVisible] = useState(BATCH_SIZE);
  const list = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const focusIndex = useRef<number | null>(null);
  const complete = visible >= items.length;

  useEffect(() => {
    if (!hydrated || complete || !sentinel.current || typeof window.IntersectionObserver !== "function") return;
    const observer = new window.IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      setVisible((count) => count === visible ? Math.min(count + BATCH_SIZE, items.length) : count);
    }, { rootMargin: "200px 0px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [hydrated, complete, visible, items.length]);

  useEffect(() => {
    if (focusIndex.current === null) return;
    const heading = list.current?.querySelectorAll<HTMLElement>(":scope > section > h2")[focusIndex.current];
    focusIndex.current = null;
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }, [visible]);

  function showMore() {
    focusIndex.current = visible;
    setVisible((count) => count === visible ? Math.min(count + BATCH_SIZE, items.length) : count);
  }

  return (
    <>
      <div ref={list} className={styles.list} data-enhanced={hydrated ? "true" : "false"}>
        {items.map((item, index) => isValidElement<{ "data-pending"?: string }>(item)
          ? cloneElement(item, { "data-pending": index >= visible ? "true" : undefined })
          : item)}
      </div>
      <div className={styles.controls} hidden={!hydrated || items.length <= BATCH_SIZE}>
        <div ref={sentinel} className={styles.sentinel} aria-hidden="true" />
        <p role="status">{complete ? "모든 변경 이력을 표시했습니다." : `총 ${items.length}건 중 ${visible}건 표시`}</p>
        {!complete && <button type="button" onClick={showMore}>변경 이력 더 보기</button>}
      </div>
    </>
  );
}
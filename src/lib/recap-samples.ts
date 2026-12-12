/** lab 시안 페이지에서 앨범 없이 보여 줄 샘플 칸 */
export const RECAP_SAMPLES = [
  { month: 1, src: "/assets/samples/sample-winter.png", title: "첫눈", author: "지수" },
  { month: 3, src: "/assets/samples/sample-spring.png", title: "벚꽃길", author: "민호" },
  { month: 5, src: "/assets/samples/sample-family.png", title: "가족 소풍", author: "엄마" },
  { month: 7, src: "/assets/samples/sample-summer.png", title: "바다", author: "유진" },
  { month: 8, src: "/assets/samples/sample-music.png", title: "페스티벌", author: "다은" },
  { month: 10, src: "/assets/samples/sample-autumn.png", title: "단풍", author: "서준" },
  { month: 12, src: "/assets/samples/sample-party.png", title: "연말 파티", author: "하린" },
].map((s) => ({ month: s.month, status: "filled", image_path: s.src, title: s.title, author_name: s.author }));

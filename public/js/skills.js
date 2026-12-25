// Bảng kỹ năng, dùng chung cho máy chủ và trình duyệt.
// id, tên, số giây diễn, số giây hồi chiêu, màu (nút và hiệu ứng cùng màu), nét vẽ biểu tượng khung 24x24
export const SKILLS = [
  ['xoay', 'Xoay vòng', 1.7, 4, '#37e6ff', 'M4 5h16M6 9.5h12M8.5 14h8M11 18.5h3'],
  ['bat-nhay', 'Bật nhảy', 1.3, 5, '#8dff6a', 'M12 15V3M7 8l5-5 5 5M4 17c2 3 14 3 16 0'],
  ['lon-nhao', 'Lộn nhào', 1.5, 10, '#ff9a4d', 'M20 12a8 8 0 1 1-3-6.2M17 1.5v4.5h-4.5'],
  ['luot-lui', 'Lướt lùi', 2.4, 9, '#ff6fe0', 'M10 5l-7 7 7 7M4 12h17M15 7h5M15 17h5'],
  ['gio-tay', 'Giơ tay', 2.4, 7, '#ffd94d', 'M12 19V9M12 12C10 5 5 4 2 5c1 6 5 9 10 9M12 12c2-7 7-8 10-7-1 6-5 9-10 9'],
  ['song-tay', 'Sóng tay', 2.2, 6, '#9fb4ff', 'M13 2L5 13h6l-1 9 9-12h-6z'],
];
export const skillOf = (id) => SKILLS.find((s) => s[0] === id);

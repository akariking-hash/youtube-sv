# YouTube 댓글 시각화·분석

Next.js 앱으로 YouTube Data API에서 댓글을 수집하고, OpenAI로 요약·감성 비율을 분석합니다. API 키는 서버 환경 변수에만 두며 브라우저로 전달되지 않습니다.

## 준비

- Node.js 20 이상 권장
- [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) 사용 설정 및 API 키
- [OpenAI API](https://platform.openai.com/api-keys) 키

## 로컬 실행

1. 의존성 설치(이미 설치된 경우 생략):

   ```bash
   npm install
   ```

2. 환경 변수 파일 생성:

   ```bash
   copy .env.example .env.local
   ```

   macOS/Linux에서는 `cp .env.example .env.local`

3. `.env.local`에 다음 변수를 채웁니다(값은 저장소에 커밋하지 마세요).

   - `YOUTUBE_API_KEY`
   - `OPENAI_API_KEY`

   선택: `OPENAI_BASE_URL`, `OPENAI_MODEL`

4. 개발 서버:

   ```bash
   npm run dev
   ```

   브라우저에서 [http://localhost:3000](http://localhost:3000) 을 엽니다.

## 빌드

```bash
npm run build
npm start
```

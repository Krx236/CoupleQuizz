#!/bin/bash
# Comprehensive test script - runs everything in one session

echo "=== [1] Killing old processes ==="
pkill -9 -f "next" 2>/dev/null
pkill -9 -f "bun --hot" 2>/dev/null
pkill -9 -f "agent-browser-launcher" 2>/dev/null
sleep 2

cd /home/z/my-project
rm -rf .next

echo "=== [2] Starting servers ==="
bun run dev > /tmp/next-dev.log 2>&1 &
cd /home/z/my-project/mini-services/couple-service
bun --hot index.ts > /tmp/couple-svc.log 2>&1 &
cd /home/z/my-project

echo "=== [3] Waiting for server ==="
for i in $(seq 1 30); do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/ 2>/dev/null)
  if [ "$CODE" = "200" ]; then
    echo "Server ready after ${i}s"
    break
  fi
  sleep 1
done

echo "=== [4] Testing API directly ==="
RESULT=$(curl -s -X POST http://localhost:3000/api/couple \
  -H "Content-Type: application/json" \
  -d '{"userName":"Alice"}' 2>&1)
echo "Create couple result: $RESULT"

# Extract user ID and couple ID
USER_ID=$(echo "$RESULT" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
COUPLE_ID=$(echo "$RESULT" | grep -o '"id":"[^"]*"' | tail -1 | cut -d'"' -f4)
JOIN_CODE=$(echo "$RESULT" | grep -o '"joinCode":"[^"]*"' | head -1 | cut -d'"' -f4)

echo "User ID: $USER_ID"
echo "Couple ID: $COUPLE_ID"
echo "Join Code: $JOIN_CODE"

echo "=== [5] Testing join ==="
JOIN_RESULT=$(curl -s -X PUT http://localhost:3000/api/couple \
  -H "Content-Type: application/json" \
  -d "{\"userName\":\"Bob\",\"joinCode\":\"$JOIN_CODE\"}" 2>&1)
echo "Join couple result: $JOIN_RESULT"

BOB_USER_ID=$(echo "$JOIN_RESULT" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
echo "Bob User ID: $BOB_USER_ID"

echo "=== [6] Testing questions API ==="
QUESTIONS=$(curl -s "http://localhost:3000/api/questions?category=basiques&userId=$USER_ID&coupleId=$COUPLE_ID&limit=5" 2>&1)
echo "Questions count: $(echo "$QUESTIONS" | grep -o '"text"' | wc -l)"

echo "=== [7] Testing send question ==="
FIRST_Q_ID=$(echo "$QUESTIONS" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
SEND_RESULT=$(curl -s -X POST http://localhost:3000/api/send-question \
  -H "Content-Type: application/json" \
  -d "{\"questionId\":\"$FIRST_Q_ID\",\"coupleId\":\"$COUPLE_ID\",\"senderId\":\"$USER_ID\",\"receiverId\":\"$BOB_USER_ID\"}" 2>&1)
echo "Send question result: $SEND_RESULT" | head -c 200
echo ""

SENT_Q_ID=$(echo "$SEND_RESULT" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

echo "=== [8] Testing respond ==="
RESPOND_RESULT=$(curl -s -X POST http://localhost:3000/api/respond \
  -H "Content-Type: application/json" \
  -d "{\"sentQuestionId\":\"$SENT_Q_ID\",\"action\":\"answer\",\"response\":\"C'est la vie!\"}" 2>&1)
echo "Respond result: $(echo $RESPOND_RESULT | head -c 200)"

echo "=== [9] Testing feedback ==="
FEEDBACK_RESULT=$(curl -s -X POST http://localhost:3000/api/feedback \
  -H "Content-Type: application/json" \
  -d "{\"sentQuestionId\":\"$SENT_Q_ID\",\"feedback\":\"liked\"}" 2>&1)
echo "Feedback result: $(echo $FEEDBACK_RESULT | head -c 200)"

echo "=== [10] Testing stats ==="
STATS=$(curl -s "http://localhost:3000/api/stats?coupleId=$COUPLE_ID" 2>&1)
echo "Stats: $STATS"

echo "=== [11] Browser test ==="
agent-browser open http://localhost:81/ 2>&1
sleep 8
agent-browser snapshot -i 2>&1

echo ""
echo "=== [12] Test create flow ==="
agent-browser click @e3
sleep 2
agent-browser fill @e4 "Chloé"
sleep 1
agent-browser click @e5
sleep 3
agent-browser snapshot -i 2>&1

echo ""
echo "=== TEST COMPLETE ==="
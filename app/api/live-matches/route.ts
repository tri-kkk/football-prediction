import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { TEAM_NAME_KR } from '../../teamLogos'

// 종료 매치 fetch용 supabase client
const supabaseLive = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

// ============================================================
// 🔥 리그 ID 매핑 (50개 - Cron과 동일!)
// ============================================================
const LEAGUE_IDS: Record<string, number> = {
  // ===== 🏆 국제 대회 =====
  'WC': 1,      // World Cup 2026
  'CL': 2,      // Champions League
  'EL': 3,      // Europa League
  'UECL': 848,  // UEFA Conference League
  'UNL': 5,     // UEFA Nations League
  'AFCON': 6,   // Africa Cup of Nations
  'ACL': 17,    // AFC Champions League Elite
  'ACL2': 18,   // AFC Champions League Two
  'AMATCH': 10, // FIFA Friendlies (A매치)

  
  // ===== 🌍 아프리카 리그 (5개) =====
  'EGY': 233,   // Egyptian Premier League
  'RSA': 288,   // South African Premier League
  'MAR': 200,   // Botola Pro
  'DZA': 187,   // Ligue 1 Algeria
  'TUN': 202,   // Ligue 1 Tunisia
  
  // ===== 🏴󠁧󠁢󠁥󠁮󠁧󠁿 잉글랜드 (4개) =====
  'PL': 39,     // Premier League
  'ELC': 40,    // Championship
  'FAC': 45,    // FA Cup
  'EFL': 48,    // EFL Cup
  
  // ===== 🇪🇸 스페인 (3개) =====
  'PD': 140,    // La Liga
  'SD': 141,    // La Liga 2
  'CDR': 143,   // Copa del Rey
  
  // ===== 🇩🇪 독일 (3개) =====
  'BL1': 78,    // Bundesliga
  'BL2': 79,    // Bundesliga 2
  'DFB': 81,    // DFB Pokal
  
  // ===== 🇮🇹 이탈리아 (3개) =====
  'SA': 135,    // Serie A
  'SB': 136,    // Serie B
  'CIT': 137,   // Coppa Italia
  
  // ===== 🇫🇷 프랑스 (3개) =====
  'FL1': 61,    // Ligue 1
  'FL2': 62,    // Ligue 2
  'CDF': 66,    // Coupe de France
  
  // ===== 🇵🇹 포르투갈 (2개) =====
  'PPL': 94,    // Primeira Liga
  'TDP': 96,    // Taca de Portugal
  
  // ===== 🇳🇱 네덜란드 (2개) =====
  'DED': 88,    // Eredivisie
  'KNV': 90,    // KNVB Beker
  
  // ===== 🇰🇷 한국 (2개) =====
  'KL1': 292,   // K League 1
  'KL2': 293,   // K League 2
  
  // ===== 🇯🇵 일본 (2개) =====
  'J1': 98,     // J1 League
  'J2': 99,     // J2 League
  
  // ===== 🇸🇦 사우디아라비아 (1개) =====
  'SAL': 307,   // Saudi Pro League
  
  // ===== 🇦🇺 호주 (1개) =====
  'ALG': 188,   // A-League
  
  // ===== 🇨🇳 중국 (1개) =====
  'CSL': 169,   // Chinese Super League
  
  // ===== 🇹🇷 터키 (1개) =====
  'TSL': 203,   // Süper Lig
  
  // ===== 🇧🇪 벨기에 (1개) =====
  'JPL': 144,   // Jupiler Pro League
  
  // ===== 🏴󠁧󠁢󠁳󠁣󠁴󠁿 스코틀랜드 (1개) =====
  'SPL': 179,   // Scottish Premiership
  
  // ===== 🇨🇭 스위스 (1개) =====
  'SSL': 207,   // Swiss Super League
  
  // ===== 🇦🇹 오스트리아 (1개) =====
  'ABL': 218,   // Austrian Bundesliga
  
  // ===== 🇬🇷 그리스 (1개) =====
  'GSL': 197,   // Super League Greece
  
  // ===== 🇩🇰 덴마크 (1개) =====
  'DSL': 119,   // Danish Superliga
  
  // ===== 🇧🇷 브라질 (1개) =====
  'BSA': 71,    // Brasileirão Série A
  
  // ===== 🇦🇷 아르헨티나 (1개) =====
  'ARG': 128,   // Liga Profesional Argentina
  
  // ===== 🌎 남미 국제대회 (2개) =====
  'COP': 13,    // Copa Libertadores
  'COS': 11,    // Copa Sudamericana
  
  // ===== 🇺🇸 미국/멕시코 (2개) =====
  'MLS': 253,   // MLS
  'LMX': 262,   // Liga MX
}

export async function GET(request: NextRequest) {
  try {
    // 🧪 테스트 모드: ?test=true 로 활성화
    const { searchParams } = new URL(request.url)
    const testMode = searchParams.get('test') === 'true'

    if (testMode) {
      console.log('🧪 테스트 모드: 임시 데이터 반환')
      return NextResponse.json(generateTestData())
    }

    const apiKey = process.env.API_FOOTBALL_KEY

    if (!apiKey) {
      return NextResponse.json(
        { error: 'API 키가 설정되지 않았습니다.' },
        { status: 500 }
      )
    }

    console.log('🔴 라이브 경기 조회 시작...')
    console.log(`📊 지원 리그: ${Object.keys(LEAGUE_IDS).length}개`)

    // API-Football에서 현재 라이브 경기 조회
    //   cache:'no-store' + revalidate:0 강제 — 간헐적 빈 응답이 캐시 문제 아니게 보장
    const response = await fetch(
      'https://v3.football.api-sports.io/fixtures?live=all',
      {
        headers: {
          'x-rapidapi-key': apiKey,
          'x-rapidapi-host': 'v3.football.api-sports.io'
        },
        cache: 'no-store',
        next: { revalidate: 0 }
      }
    )

    if (!response.ok) {
      throw new Error(`API 요청 실패: ${response.status}`)
    }

    const data = await response.json()
    const rawCount = data.response?.length || 0
    console.log('📥 받은 라이브 경기 수:', rawCount)

    // 우리가 지원하는 리그만 필터링
    const supportedLeagueIds = Object.values(LEAGUE_IDS)
    const liveMatches = (data.response || []).filter((match: any) =>
      supportedLeagueIds.includes(match.league.id)
    )

    console.log('✅ 필터링된 경기 수:', liveMatches.length)

    // 🔍 디버깅: 라이브 0건일 때 어떤 league/매치였는지 노출 (외주 진단용)
    if (liveMatches.length === 0 && rawCount > 0) {
      const skippedLeagues = (data.response || []).map((m: any) => ({
        leagueId: m.league?.id,
        leagueName: m.league?.name,
        country: m.league?.country,
      })).slice(0, 10)
      console.warn('[live-matches] all ' + rawCount + ' raw matches filtered out — skipped leagues:', JSON.stringify(skippedLeagues))
    }

    // 각 경기에 대해 상세 정보 추가로 조회
    const matchesWithDetails = await Promise.all(
      liveMatches.map(async (match: any) => {
        // 리그 코드 찾기 (역매핑)
        const leagueCode = Object.keys(LEAGUE_IDS).find(
          key => LEAGUE_IDS[key] === match.league.id
        ) || 'UNKNOWN'

        // 홈/어웨이 팀 ID 저장 (✅ 중요!)
        const homeTeamId = match.teams.home.id
        const awayTeamId = match.teams.away.id

        console.log(`🏠 Home: ${match.teams.home.name} (ID: ${homeTeamId})`)
        console.log(`✈️  Away: ${match.teams.away.name} (ID: ${awayTeamId})`)

        // 🆕 경기 이벤트 & 통계 조회
        let events: any[] = []
        let stats: any = null

        try {
          // 경기 이벤트 조회 (골, 카드, 교체)
          const eventsResponse = await fetch(
            `https://v3.football.api-sports.io/fixtures/events?fixture=${match.fixture.id}`,
            {
              headers: {
                'x-rapidapi-key': apiKey,
                'x-rapidapi-host': 'v3.football.api-sports.io'
              }
            }
          )
          
          if (eventsResponse.ok) {
            const eventsData = await eventsResponse.json()
            // ✅ homeTeamId와 awayTeamId를 전달!
            events = processEvents(eventsData.response || [], homeTeamId, awayTeamId)
            console.log(`✅ 경기 ${match.fixture.id}: ${events.length}개 이벤트`)
          }

          // 경기 통계 조회 (점유율, 슈팅 등)
          const statsResponse = await fetch(
            `https://v3.football.api-sports.io/fixtures/statistics?fixture=${match.fixture.id}`,
            {
              headers: {
                'x-rapidapi-key': apiKey,
                'x-rapidapi-host': 'v3.football.api-sports.io'
              }
            }
          )
          
          if (statsResponse.ok) {
            const statsData = await statsResponse.json()
            stats = processStats(statsData.response || [])
          }
        } catch (error) {
          console.error(`❌ 경기 ${match.fixture.id} 상세 정보 조회 실패:`, error)
        }

        return {
          id: match.fixture.id,
          fixtureId: match.fixture.id,
          leagueCode: leagueCode,
          league: match.league.name,
          leagueLogo: match.league.logo,
          country: match.league.country,
          
          // 경기 시간
          date: match.fixture.date,
          timestamp: match.fixture.timestamp,
          
          // 경기 상태
          status: match.fixture.status.short,
          statusLong: match.fixture.status.long,
          elapsed: match.fixture.status.elapsed,
          elapsedExtra: match.fixture.status.extra ?? null,
          elapsedExtra: match.fixture.status.extra ?? null,  // 추가시간 분 (예: 90+3' → elapsed=90, elapsedExtra=3)
          
          // 팀 정보
          homeTeam: match.teams.home.name,
          awayTeam: match.teams.away.name,
          homeTeamKR: translateTeamName(match.teams.home.name),
          awayTeamKR: translateTeamName(match.teams.away.name),
          homeCrest: match.teams.home.logo,
          awayCrest: match.teams.away.logo,
          
          // 현재 스코어
          homeScore: match.goals.home || 0,
          awayScore: match.goals.away || 0,
          
          // 하프타임 스코어
          halftimeHomeScore: match.score.halftime.home,
          halftimeAwayScore: match.score.halftime.away,

          // 🆕 경기 이벤트 & 통계
          events: events.length > 0 ? events : undefined,
          stats: stats
        }
      })
    )

    console.log(`📊 총 ${matchesWithDetails.length}개 경기 상세 정보 조회 완료`)

    // 🆕 최근 종료된 매치도 함께 반환 (라이브 API가 매치 종료 즉시 사라뜨려 외주 앱이 FT를 한 번도 못 받던 문제 해결)
    // ⚠️ updated_at 은 배당 동기화 크론이 계속 갱신해서 "종료 시각" 대용으로 못 씀 (과거 경기 누적 버그).
    //    → finished_at(트리거가 종료 전환 시점에 기록) 기준으로 정확히 "종료 후 30분 이내" 만 추린다.
    //    finished_at 이 아직 없는 행(트리거 적용 직후 과도기)은 commence_time 3.5h 창으로 폴백.
    //    (SQL: sql/add_finished_at_to_match_odds_latest.sql)
    let recentlyEnded: any[] = []
    try {
      const nowMs = Date.now()
      const endedCutoff = new Date(nowMs - 30 * 60 * 1000).toISOString()   // 종료 후 30분
      const startedAfter = new Date(nowMs - 3.5 * 60 * 60 * 1000).toISOString() // 폴백: 시작 3.5h 이내
      const notFuture = new Date(nowMs).toISOString()
      const { data: endedRows } = await supabaseLive
        .from('match_odds_latest')
        .select('match_id, home_team, away_team, league_code, status, elapsed, elapsed_extra, home_score, away_score, home_team_logo, away_team_logo, home_team_id, away_team_id, commence_time, finished_at')
        .in('status', ['FT', 'AET', 'PEN'])
        .gte('commence_time', startedAfter)
        .lte('commence_time', notFuture)
        .or(`finished_at.gte.${endedCutoff},finished_at.is.null`)
        .order('commence_time', { ascending: false })
        .limit(100)

      const liveIds = new Set(matchesWithDetails.map((m: any) => Number(m.id)))
      recentlyEnded = (endedRows ?? [])
        .filter((r: any) => !liveIds.has(Number(r.match_id)))
        .map((r: any) => ({
          id: Number(r.match_id),
          fixtureId: Number(r.match_id),
          leagueCode: r.league_code,
          league: r.league_code,
          leagueLogo: null,
          country: null,
          date: r.commence_time,
          timestamp: r.commence_time ? Math.floor(new Date(r.commence_time).getTime() / 1000) : null,
          status: r.status,
          statusLong: r.status === 'FT' ? 'Match Finished' : r.status === 'AET' ? 'After Extra Time' : r.status === 'PEN' ? 'Penalty Shootout' : r.status,
          elapsed: r.elapsed ?? 90,
          elapsedExtra: r.elapsed_extra ?? null,
          homeTeam: r.home_team,
          awayTeam: r.away_team,
          homeTeamKR: translateTeamName(r.home_team),
          awayTeamKR: translateTeamName(r.away_team),
          homeCrest: r.home_team_logo,
          awayCrest: r.away_team_logo,
          homeScore: r.home_score ?? 0,
          awayScore: r.away_score ?? 0,
        }))
      console.log(`📦 최근 종료 매치 ${recentlyEnded.length}개 함께 반환`)
    } catch (e) {
      console.warn('[live-matches] recently ended fetch failed:', (e as Error).message)
    }

    const allMatches = [...matchesWithDetails, ...recentlyEnded]

    return NextResponse.json({
      success: true,
      count: allMatches.length,
      matches: allMatches,
      timestamp: new Date().toISOString()
      // 보는 사람마다 API-Football 을 부르지 않게 10초 동안 나눠 쓴다
    }, { headers: { 'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=10' } })

  } catch (error: any) {
    console.error('❌ 라이브 경기 조회 실패:', error)
    return NextResponse.json(
      { 
        error: '라이브 경기를 불러올 수 없습니다.',
        details: error.message 
      },
      { status: 500 }
    )
  }
}

// 🆕 이벤트 처리 함수 (완전 수정!)
function processEvents(apiEvents: any[], homeTeamId: number, awayTeamId: number): any[] {
  return apiEvents
    .filter(event => {
      // 주요 이벤트만 필터링
      return ['Goal', 'Card', 'subst'].includes(event.type)
    })
    .map(event => {
      // ✅ 팀 ID로 정확하게 홈/어웨이 구분
      const eventTeamId = event.team.id
      const isHomeTeam = eventTeamId === homeTeamId
      
      console.log(`  Event: ${event.type} by ${event.player.name} (Team ID: ${eventTeamId}, ${isHomeTeam ? 'HOME' : 'AWAY'})`)
      
      return {
        time: event.time.elapsed,
        type: event.type === 'Goal' ? 'goal' : 
              event.type === 'Card' ? 'card' : 'subst',
        team: isHomeTeam ? 'home' : 'away', // ✅ 수정!
        player: event.player.name,
        detail: event.detail || event.comments || undefined
      }
    })
    .sort((a, b) => b.time - a.time) // 최신 이벤트가 위로
}

// 통계 처리 함수
function processStats(apiStats: any[]): any {
  if (apiStats.length !== 2) return null

  const homeStats = apiStats[0]
  const awayStats = apiStats[1]

  const getStat = (statName: string) => {
    const homeStat = homeStats.statistics.find((s: any) => s.type === statName)
    const awayStat = awayStats.statistics.find((s: any) => s.type === statName)
    
    return {
      home: parseInt(homeStat?.value || '0'),
      away: parseInt(awayStat?.value || '0')
    }
  }

  const getPossession = () => {
    const homePoss = homeStats.statistics.find((s: any) => s.type === 'Ball Possession')?.value
    const awayPoss = awayStats.statistics.find((s: any) => s.type === 'Ball Possession')?.value
    
    return {
      home: homePoss ? parseInt(homePoss.replace('%', '')) : 50,
      away: awayPoss ? parseInt(awayPoss.replace('%', '')) : 50
    }
  }

  return {
    shotsOnGoal: getStat('Shots on Goal'),
    shotsOffGoal: getStat('Shots off Goal'),
    totalShots: getStat('Total Shots'),
    possession: getPossession(),
    corners: getStat('Corner Kicks'),
    offsides: getStat('Offsides'),
    fouls: getStat('Fouls'),
    yellowCards: getStat('Yellow Cards'),
    redCards: getStat('Red Cards'),
    saves: getStat('Goalkeeper Saves')
  }
}

// 팀명 번역 함수
function translateTeamName(englishName: string): string {
  if (TEAM_NAME_KR[englishName]) {
    return TEAM_NAME_KR[englishName]
  }
  return englishName
}

// 🧪 테스트 데이터 생성 함수
function generateTestData() {
  const now = new Date()
  
  const testMatches = [
    {
      id: 1234567,
      fixtureId: 1234567,
      leagueCode: 'PL',
      league: 'Premier League',
      leagueLogo: 'https://media.api-sports.io/football/leagues/39.png',
      country: 'England',
      date: now.toISOString(),
      timestamp: Math.floor(now.getTime() / 1000),
      status: '2H',
      statusLong: 'Second Half',
      elapsed: 67,
      homeTeam: 'Manchester City',
      awayTeam: 'Liverpool',
      homeTeamKR: '맨체스터 시티',
      awayTeamKR: '리버풀',
      homeCrest: 'https://media.api-sports.io/football/teams/50.png',
      awayCrest: 'https://media.api-sports.io/football/teams/40.png',
      homeScore: 2,
      awayScore: 1,
      halftimeHomeScore: 1,
      halftimeAwayScore: 0,
      events: [
        {
          time: 23,
          type: 'goal',
          team: 'home',
          player: 'Erling Haaland',
          detail: 'Normal Goal'
        },
        {
          time: 45,
          type: 'card',
          team: 'away',
          player: 'Virgil van Dijk',
          detail: 'Yellow Card'
        },
        {
          time: 56,
          type: 'goal',
          team: 'away',
          player: 'Mohamed Salah',
          detail: 'Penalty'
        },
        {
          time: 63,
          type: 'goal',
          team: 'home',
          player: 'Kevin De Bruyne',
          detail: 'Normal Goal'
        }
      ],
      stats: {
        shotsOnGoal: { home: 8, away: 5 },
        shotsOffGoal: { home: 4, away: 3 },
        possession: { home: 58, away: 42 },
        corners: { home: 7, away: 4 },
        offsides: { home: 2, away: 1 },
        fouls: { home: 9, away: 12 },
        yellowCards: { home: 1, away: 2 },
        redCards: { home: 0, away: 0 }
      }
    }
  ]

  return {
    success: true,
    count: testMatches.length,
    matches: testMatches,
    timestamp: now.toISOString(),
    testMode: true
  }
}

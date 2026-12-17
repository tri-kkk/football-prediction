# 플픽 자동 발행 작업 등록 (오스카님이 직접 실행)
# 등록 다음 날부터 매일 10:30, 16:30 에 run_queue_reserve.bat 실행. 로그인 상태가 필요하므로 '로그온했을 때만 실행'.
# 지우기: Unregister-ScheduledTask -TaskName PlaypickBlogQueue -Confirm:$false
$bat = Join-Path $PSScriptRoot "run_queue_reserve.bat"
$action = New-ScheduledTaskAction -Execute $bat -WorkingDirectory $PSScriptRoot
$triggers = @(
    New-ScheduledTaskTrigger -Daily -At (Get-Date).Date.AddDays(1).AddHours(10.5)
    New-ScheduledTaskTrigger -Daily -At (Get-Date).Date.AddDays(1).AddHours(16.5)
)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1)
Register-ScheduledTask -TaskName "PlaypickBlogQueue" -Action $action -Trigger $triggers -Settings $settings -Description "Playbypick blog queue reserve publish" -Force

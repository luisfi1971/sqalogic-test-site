<#
.SYNOPSIS
  Run the SV-PAY UI test cases on BlazeMeter BlazeGrid (cloud Chrome + BlazeMeter report).

.EXAMPLE
  .\run-blazegrid.ps1 -KeyFile "$env:USERPROFILE\Downloads\api-key (1).json"
  .\run-blazegrid.ps1            # uses BZM_API_KEY_ID / BZM_API_KEY_SECRET already in the environment
#>
param(
    [string]$KeyFile
)

if ($KeyFile) {
    $key = Get-Content -Raw -Path $KeyFile | ConvertFrom-Json
    $env:BZM_API_KEY_ID = $key.id
    $env:BZM_API_KEY_SECRET = $key.secret
}
if (-not $env:BZM_API_KEY_ID -or -not $env:BZM_API_KEY_SECRET) {
    Write-Error "Set BZM_API_KEY_ID and BZM_API_KEY_SECRET, or pass -KeyFile <api-key.json> (BlazeMeter > Settings > API Keys)."
    exit 1
}

Set-Location $PSScriptRoot
python -m pytest sv_payment_ui_grid_test.py -v -s -p no:cacheprovider -W ignore

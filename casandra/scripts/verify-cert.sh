#!/bin/bash

echo "Checking for Developer ID certificates..."
echo ""

security find-identity -v -p codesigning | grep "Developer ID" || echo "No Developer ID certificates found"

echo ""
echo "If you see your certificate above, it's ready to use!"
echo "Team ID: GLHM298BPP"

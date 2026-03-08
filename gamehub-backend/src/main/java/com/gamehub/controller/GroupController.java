package com.gamehub.controller;

import com.gamehub.dto.*;
import com.gamehub.security.JwtUtil;
import com.gamehub.service.GroupService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/groups")
@CrossOrigin(origins = "http://localhost:3000")
public class GroupController {

    @Autowired
    private GroupService groupService;

    @Autowired(required = false)  // Make optional during transition
    private JwtUtil jwtUtil;

    /**
     * Extract userId from either:
     * 1. Authorization Bearer token (new way)
     * 2. User-Id header (old way - for backward compatibility)
     */
    private String getUserId(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "User-Id", required = false) String userId
    ) {
        // Try JWT token first (new way)
        if (authHeader != null && authHeader.startsWith("Bearer ") && jwtUtil != null) {
            try {
                String token = authHeader.substring(7);
                return jwtUtil.extractUserId(token);
            } catch (Exception e) {
                System.err.println("JWT extraction failed: " + e.getMessage());
                // Fall through to try User-Id header
            }
        }
        
        // Fall back to User-Id header (old way)
        if (userId != null && !userId.isEmpty()) {
            return userId;
        }
        
        // Neither method provided
        throw new RuntimeException("No authentication provided. Send either 'Authorization: Bearer <token>' or 'User-Id: <id>' header");
    }

    @PostMapping("/create")
    public ResponseEntity<?> createGroup(
            @RequestBody CreateGroupRequest request,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "User-Id", required = false) String userId
    ) {
        try {
            String extractedUserId = getUserId(authHeader, userId);
            GroupDTO group = groupService.createGroup(extractedUserId, request);
            return ResponseEntity.ok(group);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/join")
    public ResponseEntity<?> joinGroup(
            @RequestBody JoinGroupRequest request,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "User-Id", required = false) String userId
    ) {
        try {
            String extractedUserId = getUserId(authHeader, userId);
            GroupDTO group = groupService.joinGroup(extractedUserId, request);
            return ResponseEntity.ok(group);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/my-groups")
    public ResponseEntity<?> getMyGroups(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "User-Id", required = false) String userId
    ) {
        try {
            String extractedUserId = getUserId(authHeader, userId);
            List<GroupDTO> groups = groupService.getUserGroups(extractedUserId);
            return ResponseEntity.ok(groups);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/current")
    public ResponseEntity<?> getCurrentGroup(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "User-Id", required = false) String userId
    ) {
        try {
            String extractedUserId = getUserId(authHeader, userId);
            GroupDTO group = groupService.getCurrentGroup(extractedUserId);
            return ResponseEntity.ok(group);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/{groupId}/members")
    public ResponseEntity<?> getGroupMembers(
            @PathVariable String groupId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "User-Id", required = false) String userId
    ) {
        try {
            String extractedUserId = getUserId(authHeader, userId);
            List<GroupMemberDTO> members = groupService.getGroupMembers(groupId, extractedUserId);
            return ResponseEntity.ok(members);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/{groupId}/leaderboard")
    public ResponseEntity<?> getLeaderboard(
            @PathVariable String groupId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "User-Id", required = false) String userId
    ) {
        try {
            String extractedUserId = getUserId(authHeader, userId);
            List<LeaderboardEntryDTO> leaderboard = groupService.getGroupLeaderboard(groupId, extractedUserId);
            return ResponseEntity.ok(leaderboard);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/switch/{groupId}")
    public ResponseEntity<?> switchGroup(
            @PathVariable String groupId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "User-Id", required = false) String userId
    ) {
        try {
            String extractedUserId = getUserId(authHeader, userId);
            groupService.switchGroup(extractedUserId, groupId);
            return ResponseEntity.ok("Switched successfully");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}